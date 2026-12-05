-- Imports (docs/SPEC.md > Imports) and the section membership rules they rely on.
-- The server checks every row with Zod and resolves names to ids first; each import_* function then writes
-- its whole file in one transaction (a function call is atomic) and records it in import_batches.

-- ---------------------------------------------------------------------------------------------------------------
-- Block sections: a student in a section rates every class of that section.
-- ---------------------------------------------------------------------------------------------------------------

-- Where an enrolment came from: 'section' (block membership, kept in step by the triggers below) or
-- 'list' (an irregular class list or a hand-added class). Only 'section' ones follow section changes.
alter table enrolments add column source text not null default 'list' check (source in ('section', 'list'));

create function enrol_section_member() returns trigger language plpgsql as $$
begin
  insert into enrolments (student_id, class_id, source)
    select new.student_id, c.id, 'section' from classes c where c.section_id = new.section_id
    on conflict (student_id, class_id) do nothing;
  return null;
end $$;
create trigger student_sections_enrol after insert on student_sections
  for each row execute function enrol_section_member();

create function enrol_class_section() returns trigger language plpgsql as $$
begin
  insert into enrolments (student_id, class_id, source)
    select ss.student_id, new.id, 'section' from student_sections ss where ss.section_id = new.section_id
    on conflict (student_id, class_id) do nothing;
  return null;
end $$;
create trigger classes_enrol after insert on classes
  for each row execute function enrol_class_section();

-- Leaving a section drops its classes, except any the student already started or submitted (those stay,
-- so a form is never orphaned; "not my class" covers a wrong one).
create function unenrol_section_member() returns trigger language plpgsql as $$
begin
  delete from enrolments e
    using classes c
    where e.class_id = c.id and c.section_id = old.section_id and e.student_id = old.student_id
      and e.source = 'section'
      and not exists (select 1 from responses r where r.enrolment_id = e.id);
  return null;
end $$;
create trigger student_sections_unenrol after delete on student_sections
  for each row execute function unenrol_section_member();

-- ---------------------------------------------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------------------------------------------

-- "IT 314", "IT-314", "it314" -> "IT314".
create function course_key(p text) returns text language sql immutable as $$
  select regexp_replace(upper(coalesce(p, '')), '[\s-]', '', 'g');
$$;

-- The section for program + year + block + shift in a semester, created if it doesn't exist yet.
create function ensure_section(p_semester int, p_program smallint, p_year smallint, p_block text, p_shift text)
  returns int language plpgsql as $$
declare
  v_id int;
begin
  select id into v_id from sections
    where semester_id = p_semester and program_id = p_program and year_level = p_year and block = p_block
      and shift = p_shift;
  if v_id is null then
    insert into sections (semester_id, college_id, program_id, year_level, block, shift, code)
      values (p_semester, 0, p_program, p_year, p_block, p_shift, '')  -- college_id and code set by sections_fill
      returning id into v_id;
  end if;
  return v_id;
end $$;

-- Records the import and audits it. Returns the report with the batch id.
create function import_finish(p_semester int, p_kind text, p_file text, p_actor uuid, p_report jsonb)
  returns jsonb language plpgsql as $$
declare
  v_batch int;
begin
  insert into import_batches (semester_id, kind, file_name, uploaded_by, status, report, published_at)
    values (p_semester, p_kind, left(p_file, 200), p_actor, 'published', p_report, now())
    returning id into v_batch;
  perform audit(p_actor::text, 'import.' || p_kind, left(p_file, 200), p_report || jsonb_build_object('batch', v_batch));
  return p_report || jsonb_build_object('batch', v_batch);
end $$;

create function import_check(p_semester int, p_actor uuid) returns void language plpgsql as $$
begin
  if not exists (select 1 from admins where user_id = p_actor) then
    raise exception 'only an SAO admin can import';
  end if;
  if not exists (select 1 from semesters where id = p_semester) then
    raise exception 'semester % not found', p_semester;
  end if;
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- One function per kind. p_rows: the valid rows only, already resolved. p_skipped: invalid rows left out.
-- ---------------------------------------------------------------------------------------------------------------

-- Rows: {id?, college_id, last_name, first_name, middle_initial?, academic_rank?}. With id: update that
-- instructor (the SAO said "same one", or the name matched exactly).
create function import_instructors(p_semester int, p_file text, p_actor uuid, p_rows jsonb, p_skipped int default 0)
  returns jsonb language plpgsql as $$
declare
  r jsonb;
  v_new boolean;
  n_created int := 0;
  n_updated int := 0;
begin
  perform import_check(p_semester, p_actor);
  for r in select * from jsonb_array_elements(p_rows) loop
    if r ? 'id' and r->>'id' is not null then
      update instructors set
        college_id = (r->>'college_id')::smallint,
        middle_initial = coalesce(r->>'middle_initial', middle_initial),
        academic_rank = coalesce(r->>'academic_rank', academic_rank)
      where id = (r->>'id')::int;
      if not found then raise exception 'instructor % not found', r->>'id'; end if;
      n_updated := n_updated + 1;
    else
      insert into instructors (college_id, last_name, first_name, middle_initial, academic_rank)
        values ((r->>'college_id')::smallint, r->>'last_name', r->>'first_name', r->>'middle_initial',
                r->>'academic_rank')
        on conflict (college_id, last_name, first_name) do update set
          middle_initial = coalesce(excluded.middle_initial, instructors.middle_initial),
          academic_rank = coalesce(excluded.academic_rank, instructors.academic_rank)
        returning (xmax = 0) into v_new;
      if v_new then n_created := n_created + 1; else n_updated := n_updated + 1; end if;
    end if;
  end loop;
  return import_finish(p_semester, 'instructors', p_file, p_actor,
    jsonb_build_object('created', n_created, 'updated', n_updated, 'skipped', p_skipped));
end $$;

-- Rows: {id?, college_id, course_code, title, units?}. With id: that subject takes this code, title and units
-- (same code spelled differently, or the SAO said a renumbered subject is the same one).
create function import_subjects(p_semester int, p_file text, p_actor uuid, p_rows jsonb, p_skipped int default 0)
  returns jsonb language plpgsql as $$
declare
  r jsonb;
  v_new boolean;
  n_created int := 0;
  n_updated int := 0;
begin
  perform import_check(p_semester, p_actor);
  for r in select * from jsonb_array_elements(p_rows) loop
    if r ? 'id' and r->>'id' is not null then
      update subjects set
        course_code = r->>'course_code',
        title = r->>'title',
        units = coalesce((r->>'units')::numeric, units)
      where id = (r->>'id')::int;
      if not found then raise exception 'subject % not found', r->>'id'; end if;
      n_updated := n_updated + 1;
    else
      insert into subjects (college_id, course_code, title, units)
        values ((r->>'college_id')::smallint, r->>'course_code', r->>'title', (r->>'units')::numeric)
        on conflict (college_id, course_code) do update set
          title = excluded.title,
          units = coalesce(excluded.units, subjects.units)
        returning (xmax = 0) into v_new;
      if v_new then n_created := n_created + 1; else n_updated := n_updated + 1; end if;
    end if;
  end loop;
  return import_finish(p_semester, 'subjects', p_file, p_actor,
    jsonb_build_object('created', n_created, 'updated', n_updated, 'skipped', p_skipped));
end $$;

-- Rows: {program_id, year_level, block, shift, subject_id, instructor_id}. Sections are created as needed;
-- a class already loaded is left as it is.
create function import_classes(p_semester int, p_file text, p_actor uuid, p_rows jsonb, p_skipped int default 0)
  returns jsonb language plpgsql as $$
declare
  r jsonb;
  v_section int;
  v_class int;
  n_created int := 0;
  n_existing int := 0;
  n_sections int;
begin
  perform import_check(p_semester, p_actor);
  select count(*) into n_sections from sections where semester_id = p_semester;
  for r in select * from jsonb_array_elements(p_rows) loop
    v_section := ensure_section(p_semester, (r->>'program_id')::smallint, (r->>'year_level')::smallint,
                                r->>'block', r->>'shift');
    insert into classes (semester_id, instructor_id, subject_id, section_id)
      values (p_semester, (r->>'instructor_id')::int, (r->>'subject_id')::int, v_section)
      on conflict (semester_id, instructor_id, subject_id, section_id) do nothing
      returning id into v_class;
    if v_class is null then n_existing := n_existing + 1; else n_created := n_created + 1; end if;
    v_class := null;
  end loop;
  return import_finish(p_semester, 'classes', p_file, p_actor, jsonb_build_object(
    'created', n_created, 'existing', n_existing, 'skipped', p_skipped,
    'new_sections', (select count(*) from sections where semester_id = p_semester) - n_sections));
end $$;

-- Rows: {student_id, last_name, first_name, middle_initial?, suffix?, birthdate_hash?, college_id,
--        section?: {program_id, year_level, block, shift}}.
-- Upserts by student ID. A missing birthdate never wipes a stored one. The row's section becomes the student's
-- only block section this semester (no section = irregular), so a re-import moves students who changed section.
create function import_students(p_semester int, p_file text, p_actor uuid, p_rows jsonb, p_skipped int default 0)
  returns jsonb language plpgsql as $$
declare
  r jsonb;
  v_student int;
  v_new boolean;
  v_section int;
  v_moved int;
  n_created int := 0;
  n_updated int := 0;
  n_moved int := 0;
  n_irregular int := 0;
begin
  perform import_check(p_semester, p_actor);
  for r in select * from jsonb_array_elements(p_rows) loop
    insert into students (student_id, last_name, first_name, middle_initial, suffix, birthdate_hash, college_id)
      values (r->>'student_id', r->>'last_name', r->>'first_name', r->>'middle_initial', r->>'suffix',
              r->>'birthdate_hash', (r->>'college_id')::smallint)
      on conflict (student_id) do update set
        last_name = excluded.last_name,
        first_name = excluded.first_name,
        middle_initial = excluded.middle_initial,
        suffix = excluded.suffix,
        college_id = excluded.college_id,
        birthdate_hash = coalesce(excluded.birthdate_hash, students.birthdate_hash)
      returning id, (xmax = 0) into v_student, v_new;
    if v_new then n_created := n_created + 1; else n_updated := n_updated + 1; end if;

    v_section := null;
    if jsonb_typeof(r->'section') = 'object' then
      v_section := ensure_section(p_semester, (r->'section'->>'program_id')::smallint,
                                  (r->'section'->>'year_level')::smallint, r->'section'->>'block',
                                  r->'section'->>'shift');
    else
      n_irregular := n_irregular + 1;
    end if;

    delete from student_sections ss using sections s
      where ss.section_id = s.id and s.semester_id = p_semester and ss.student_id = v_student
        and ss.section_id is distinct from v_section;
    get diagnostics v_moved = row_count;
    if v_moved > 0 and not v_new then n_moved := n_moved + 1; end if;

    if v_section is not null then
      insert into student_sections (student_id, section_id) values (v_student, v_section)
        on conflict do nothing;
    end if;
  end loop;
  return import_finish(p_semester, 'students', p_file, p_actor, jsonb_build_object(
    'created', n_created, 'updated', n_updated, 'moved', n_moved, 'irregular', n_irregular, 'skipped', p_skipped));
end $$;

-- Rows: {row, student_id, program_id, year_level, block, shift, course_code, instructor_last_name?}.
-- Resolved here (students and classes can number in the thousands). With p_commit = false it only reports
-- which rows can't be matched, for the review step; with true it adds the ones that can.
create function import_enrolments(p_semester int, p_file text, p_actor uuid, p_rows jsonb, p_skipped int default 0,
                                  p_commit boolean default false)
  returns jsonb language plpgsql as $$
declare
  r jsonb;
  v_student int;
  v_section int;
  v_class int;
  v_matches int;
  v_label text;
  v_errors jsonb := '[]';
  n_created int := 0;
  n_existing int := 0;
begin
  perform import_check(p_semester, p_actor);
  for r in select * from jsonb_array_elements(p_rows) loop
    select id into v_student from students where student_id = r->>'student_id';
    select id, code into v_section, v_label from sections
      where semester_id = p_semester and program_id = (r->>'program_id')::smallint
        and year_level = (r->>'year_level')::smallint and block = r->>'block' and shift = r->>'shift';
    select count(*), min(c.id) into v_matches, v_class
      from classes c
      join subjects su on su.id = c.subject_id
      join instructors i on i.id = c.instructor_id
      where c.section_id = v_section and course_key(su.course_code) = course_key(r->>'course_code')
        and (r->>'instructor_last_name' is null or lower(i.last_name) = lower(r->>'instructor_last_name'));

    if v_student is null then
      v_errors := v_errors || jsonb_build_object('row', r->'row',
        'message', format('No student with ID %s. Import the student list first.', r->>'student_id'));
    elsif v_section is null then
      v_errors := v_errors || jsonb_build_object('row', r->'row',
        'message', 'That section has no classes this semester. Import the classes first.');
    elsif v_matches = 0 then
      v_errors := v_errors || jsonb_build_object('row', r->'row',
        'message', format('No %s class in %s this semester.', r->>'course_code', v_label));
    elsif v_matches > 1 then
      v_errors := v_errors || jsonb_build_object('row', r->'row',
        'message', format('%s instructors teach %s in %s: add the instructor last name.', v_matches,
                          r->>'course_code', v_label));
    elsif p_commit then
      insert into enrolments (student_id, class_id, source) values (v_student, v_class, 'list')
        on conflict (student_id, class_id) do nothing;
      if found then n_created := n_created + 1; else n_existing := n_existing + 1; end if;
    end if;
  end loop;

  if not p_commit then
    return jsonb_build_object('errors', v_errors);
  end if;
  return import_finish(p_semester, 'enrolments', p_file, p_actor, jsonb_build_object(
    'created', n_created, 'existing', n_existing, 'skipped', p_skipped + jsonb_array_length(v_errors),
    'errors', v_errors));
end $$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
