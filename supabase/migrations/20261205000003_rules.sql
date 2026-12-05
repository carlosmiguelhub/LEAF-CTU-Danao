-- Rules the database enforces even if server code has a bug (docs/SPEC.md > Rules worth copying).
-- The server passes student ids from its signed session cookie, never from the browser.

-- ---------------------------------------------------------------------------------------------------------------
-- Housekeeping
-- ---------------------------------------------------------------------------------------------------------------

create function set_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger students_updated_at before update on students for each row execute function set_updated_at();
create trigger instructors_updated_at before update on instructors for each row execute function set_updated_at();
create trigger subjects_updated_at before update on subjects for each row execute function set_updated_at();

-- "BSIT 3A Day" from the program code, year, block and shift; the section's college is its program's college.
create function sections_fill() returns trigger language plpgsql as $$
declare
  p programs;
begin
  select * into p from programs where id = new.program_id;
  new.college_id := p.college_id;
  new.code := p.code || ' ' || new.year_level || new.block || ' ' || new.shift;
  return new;
end $$;
create trigger sections_code before insert or update on sections for each row execute function sections_fill();

-- A class's section belongs to the class's semester.
create function classes_same_semester() returns trigger language plpgsql as $$
begin
  if not exists (select 1 from sections where id = new.section_id and semester_id = new.semester_id) then
    raise exception 'section % is not in semester %', new.section_id, new.semester_id;
  end if;
  return new;
end $$;
create trigger classes_semester before insert or update on classes for each row execute function classes_same_semester();

-- ---------------------------------------------------------------------------------------------------------------
-- Audit log: append-only. Row triggers don't fire on TRUNCATE, so block that too on tables that keep history.
-- ---------------------------------------------------------------------------------------------------------------

create function forbid_audit_changes() returns trigger language plpgsql as $$
begin
  raise exception 'audit_log is append-only';
end $$;
create trigger audit_log_append_only before update or delete on audit_log
  for each row execute function forbid_audit_changes();

create function forbid_truncate() returns trigger language plpgsql as $$
begin
  raise exception '% cannot be truncated', tg_table_name;
end $$;
create trigger audit_log_no_truncate before truncate on audit_log for each statement execute function forbid_truncate();
create trigger responses_no_truncate before truncate on responses for each statement execute function forbid_truncate();
create trigger answers_no_truncate before truncate on answers for each statement execute function forbid_truncate();
create trigger comments_no_truncate before truncate on comments for each statement execute function forbid_truncate();

create function audit(p_actor text, p_action text, p_target text, p_detail jsonb default null) returns void
  language sql as $$
  insert into audit_log (actor, action, target, detail) values (p_actor, p_action, p_target, p_detail);
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Responses: start in progress, submit only through check_submission, then locked except a logged SAO void.
-- ---------------------------------------------------------------------------------------------------------------

create function responses_start_in_progress() returns trigger language plpgsql as $$
begin
  if new.status <> 'in_progress' or new.voided_by is not null then
    raise exception 'responses must start in progress';
  end if;
  return new;
end $$;
create trigger responses_insert before insert on responses for each row execute function responses_start_in_progress();

-- Submitting needs an open period and all 30 items answered. The score is computed here, never trusted.
create function check_submission() returns trigger language plpgsql as $$
declare
  p evaluation_periods;
  expected int;
  answered int;
  total int;
begin
  select * into p from evaluation_periods where id = new.period_id;
  if p.status <> 'open' or now() < coalesce(p.opens_at, '-infinity') or now() > coalesce(p.closes_at, 'infinity') then
    raise exception 'the evaluation period is not open';
  end if;
  select count(*) into expected from questionnaire_items;
  select count(*), sum(score) into answered, total from answers where response_id = new.id;
  if answered <> expected then
    raise exception 'response has % of % items answered', answered, expected;
  end if;
  new.total_score := total;
  new.submitted_at := now();
  new.updated_at := now();
  return new;
end $$;
create trigger responses_submit before update on responses
  for each row when (old.status = 'in_progress' and new.status = 'submitted')
  execute function check_submission();

-- Void by setting voided_by and void_reason. The time and the audit entry are written here.
create function check_void() returns trigger language plpgsql as $$
begin
  if old.status <> 'submitted' then
    raise exception 'only submitted responses can be voided';
  end if;
  if not exists (select 1 from admins where user_id = new.voided_by) then
    raise exception 'only an SAO admin can void a response';
  end if;
  if coalesce(btrim(new.void_reason), '') = '' then
    raise exception 'voiding a response needs a reason';
  end if;
  new.voided_at := now();
  perform audit(new.voided_by::text, 'response.void', new.id::text, jsonb_build_object('reason', new.void_reason));
  return new;
end $$;
create trigger responses_void before update on responses
  for each row when (old.voided_by is null and new.voided_by is not null)
  execute function check_void();

-- After submit, only a one-time void and dropping the student link (student deleted) may change.
create function forbid_submitted_changes() returns trigger language plpgsql as $$
declare
  changeable constant text[] := array['enrolment_id', 'voided_at', 'voided_by', 'void_reason'];
begin
  if old.status <> 'submitted' then
    return coalesce(new, old);
  end if;
  if tg_op = 'DELETE' then
    raise exception 'submitted responses cannot be deleted';
  end if;
  if (to_jsonb(new) - changeable) <> (to_jsonb(old) - changeable) then
    raise exception 'submitted responses cannot be changed';
  end if;
  if old.voided_by is not null and (new.voided_by, new.void_reason, new.voided_at)
       is distinct from (old.voided_by, old.void_reason, old.voided_at) then
    raise exception 'a void cannot be changed';
  end if;
  if new.enrolment_id is not null and new.enrolment_id is distinct from old.enrolment_id then
    raise exception 'a submitted response cannot move to another student';
  end if;
  return new;
end $$;
-- Named to run after responses_submit and responses_void (triggers fire in name order).
create trigger responses_x_lock before update or delete on responses
  for each row execute function forbid_submitted_changes();

-- Answers and the comment are locked once their response is submitted. FOR SHARE makes an answer write and a
-- submit of the same response wait for each other, so nothing changes after the submit check has read it.
create function forbid_submitted_child_changes() returns trigger language plpgsql as $$
declare
  s response_status;
begin
  select status into s from responses where id = coalesce(new.response_id, old.response_id) for share;
  if s = 'submitted' then
    raise exception 'submitted responses cannot be changed';
  end if;
  return coalesce(new, old);
end $$;
create trigger answers_lock before insert or update or delete on answers
  for each row execute function forbid_submitted_child_changes();
create trigger comments_lock before insert or update or delete on comments
  for each row execute function forbid_submitted_child_changes();

-- ---------------------------------------------------------------------------------------------------------------
-- Evaluation periods: draft -> open -> closed, or cancelled while nothing is submitted.
-- ---------------------------------------------------------------------------------------------------------------

-- Classes in the period's semester whose section is in one of the period's colleges.
create function period_candidate_classes(p_period int) returns setof int language sql stable as $$
  select c.id
  from evaluation_periods p
  join classes c on c.semester_id = p.semester_id
  join sections s on s.id = c.section_id
  join period_colleges pc on pc.period_id = p.id and pc.college_id = s.college_id
  where p.id = p_period;
$$;

-- How one class reads on a report right now.
create function class_snapshot(p_class int) returns jsonb language sql stable as $$
  select jsonb_build_object(
    'instructor_id', i.id,
    'last_name', i.last_name, 'first_name', i.first_name, 'middle_initial', i.middle_initial,
    'academic_rank', i.academic_rank,
    'college_id', s.college_id, 'college_code', co.code, 'college_name', co.name,
    'instructor_college_id', i.college_id,
    'course_code', su.course_code, 'subject_title', su.title,
    'section', s.code)
  from classes c
  join instructors i on i.id = c.instructor_id
  join subjects su on su.id = c.subject_id
  join sections s on s.id = c.section_id
  join colleges co on co.id = s.college_id
  where c.id = p_class;
$$;

create function open_period(p_period int, p_actor uuid) returns int language plpgsql as $$
declare
  p evaluation_periods;
  n int;
begin
  select * into p from evaluation_periods where id = p_period for update;
  if not found then raise exception 'period % not found', p_period; end if;
  if p.status <> 'draft' then raise exception 'period % is already %', p_period, p.status; end if;
  if p.closes_at is not null and p.closes_at <= now() then raise exception 'the closing date has already passed'; end if;

  insert into period_classes (period_id, class_id) select p_period, c from period_candidate_classes(p_period) c;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'no classes in the chosen colleges this semester'; end if;

  update evaluation_periods set status = 'open', opened_at = now(), opens_at = coalesce(opens_at, now()) where id = p_period;
  perform audit(p_actor::text, 'period.open', p_period::text, jsonb_build_object('classes', n));
  return n;
end $$;

-- Students in the period who still have a form to do (not submitted, not marked "not my class").
create function period_students_left(p_period int) returns int language sql stable as $$
  select count(distinct e.student_id)::int
  from period_classes pc
  join enrolments e on e.class_id = pc.class_id
  where pc.period_id = p_period
    and not exists (select 1 from not_my_class n where n.enrolment_id = e.id and n.period_id = p_period)
    and not exists (select 1 from responses r where r.period_id = p_period and r.enrolment_id = e.id
                    and r.status = 'submitted' and r.voided_at is null);
$$;

-- Closing freezes each class's report details (see period_classes_snapshot below).
create function close_period(p_period int, p_actor text) returns void language plpgsql as $$
declare
  p evaluation_periods;
begin
  select * into p from evaluation_periods where id = p_period for update;
  if not found then raise exception 'period % not found', p_period; end if;
  if p.status <> 'open' then raise exception 'only an open period can be closed (period % is %)', p_period, p.status; end if;
  -- closes_at stays the planned time; closed_at is when it actually closed.
  update evaluation_periods set status = 'closed', closed_at = now() where id = p_period;
  perform audit(p_actor, 'period.close', p_period::text, jsonb_build_object('students_left', period_students_left(p_period)));
end $$;

-- For the scheduled job: close every open period whose closing time has passed.
create function close_due_periods() returns int language plpgsql as $$
declare
  r record;
  n int := 0;
begin
  for r in select id from evaluation_periods where status = 'open' and closes_at <= now() loop
    perform close_period(r.id, 'system');
    n := n + 1;
  end loop;
  return n;
end $$;

-- A mistaken period can be cancelled while no form has been submitted. Its classes are freed for a new period.
create function cancel_period(p_period int, p_actor uuid) returns void language plpgsql as $$
declare
  p evaluation_periods;
begin
  select * into p from evaluation_periods where id = p_period for update;
  if not found then raise exception 'period % not found', p_period; end if;
  if p.status not in ('draft', 'open') then raise exception 'a % period cannot be cancelled', p.status; end if;
  if exists (select 1 from responses where period_id = p_period and status = 'submitted') then
    raise exception 'forms were already submitted in this period; close it instead';
  end if;
  delete from responses where period_id = p_period;
  delete from not_my_class where period_id = p_period;
  delete from period_classes where period_id = p_period;
  update evaluation_periods set status = 'cancelled', cancelled_at = now() where id = p_period;
  perform audit(p_actor::text, 'period.cancel', p_period::text);
end $$;

-- Status only moves forward through the functions above.
create function check_period_status() returns trigger language plpgsql as $$
begin
  if new.status = old.status then return new; end if;
  if not ((old.status = 'draft' and new.status in ('open', 'cancelled'))
       or (old.status = 'open' and new.status in ('closed', 'cancelled'))) then
    raise exception 'a period cannot go from % to %', old.status, new.status;
  end if;
  return new;
end $$;
create trigger evaluation_periods_status before update of status on evaluation_periods
  for each row execute function check_period_status();

-- Colleges can only change while the period is a draft.
create function forbid_college_changes() returns trigger language plpgsql as $$
begin
  if (select status from evaluation_periods where id = coalesce(new.period_id, old.period_id)) not in ('draft', 'cancelled') then
    raise exception 'colleges can only change while the period is a draft';
  end if;
  return coalesce(new, old);
end $$;
create trigger period_colleges_draft_only before insert or update or delete on period_colleges
  for each row execute function forbid_college_changes();

-- When a period closes, each class keeps the details its report prints. Fixing a name in Records afterwards
-- changes the next semester, not reports already handed out.
create function snapshot_period() returns trigger language plpgsql as $$
begin
  update period_classes set snapshot = class_snapshot(class_id) where period_id = new.id and snapshot is null;
  return null;
end $$;
create trigger evaluation_periods_snapshot after update of status on evaluation_periods
  for each row when (new.status = 'closed' and old.status is distinct from 'closed')
  execute function snapshot_period();

create function forbid_snapshot_changes() returns trigger language plpgsql as $$
begin
  if old.snapshot is not null and new.snapshot is distinct from old.snapshot then
    raise exception 'a closed period''s report details cannot be changed';
  end if;
  return new;
end $$;
create trigger period_classes_snapshot_lock before update on period_classes
  for each row execute function forbid_snapshot_changes();

-- ---------------------------------------------------------------------------------------------------------------
-- Student actions. Each checks, in one step, that the student is enrolled and the class is open right now.
-- ---------------------------------------------------------------------------------------------------------------

-- The student's place to rate a class: their enrolment in an open period, not marked "not my class".
create function student_open_form(p_student int, p_class int)
  returns table (enrolment_id int, period_id int) language sql stable as $$
  select e.id, p.id
  from enrolments e
  join period_classes pc on pc.class_id = e.class_id
  join evaluation_periods p on p.id = pc.period_id and p.status = 'open'
    and now() >= coalesce(p.opens_at, '-infinity') and now() <= coalesce(p.closes_at, 'infinity')
  where e.student_id = p_student and e.class_id = p_class
    and not exists (select 1 from not_my_class n where n.enrolment_id = e.id and n.period_id = p.id);
$$;

-- The response for this form, created on the first answer.
create function student_response(p_student int, p_class int) returns uuid language plpgsql as $$
declare
  f record;
  v_id uuid;
  v_status response_status;
begin
  select * into f from student_open_form(p_student, p_class);
  if not found then raise exception 'this class is not open for rating'; end if;
  insert into responses (period_id, class_id, enrolment_id) values (f.period_id, p_class, f.enrolment_id)
    on conflict (period_id, enrolment_id) where voided_at is null do nothing;
  select id, status into v_id, v_status from responses
    where period_id = f.period_id and enrolment_id = f.enrolment_id and voided_at is null;
  if v_status = 'submitted' then raise exception 'this form was already submitted'; end if;
  return v_id;
end $$;

create function student_save_answer(p_student int, p_class int, p_item int, p_score int) returns void
  language plpgsql as $$
declare
  v_response uuid := student_response(p_student, p_class);
begin
  insert into answers (response_id, item_no, score) values (v_response, p_item, p_score)
    on conflict (response_id, item_no) do update set score = excluded.score;
  update responses set updated_at = now() where id = v_response;
end $$;

create function student_save_comment(p_student int, p_class int, p_comment text) returns void language plpgsql as $$
declare
  v_response uuid := student_response(p_student, p_class);
begin
  if coalesce(btrim(p_comment), '') = '' then
    delete from comments where response_id = v_response;
  else
    insert into comments (response_id, body) values (v_response, btrim(p_comment))
      on conflict (response_id) do update set body = excluded.body;
  end if;
  update responses set updated_at = now() where id = v_response;
end $$;

-- Returns nothing on purpose: students never see their score.
create function student_submit(p_student int, p_class int) returns void language plpgsql as $$
declare
  v_response uuid := student_response(p_student, p_class);
begin
  update responses set status = 'submitted' where id = v_response;
end $$;

-- Mark or unmark "not my class" while the period is open and the form isn't submitted.
create function student_set_not_mine(p_student int, p_class int, p_not_mine boolean) returns void language plpgsql as $$
declare
  v_enrolment int;
  v_period int;
begin
  select e.id, p.id into v_enrolment, v_period
  from enrolments e
  join period_classes pc on pc.class_id = e.class_id
  join evaluation_periods p on p.id = pc.period_id and p.status = 'open'
    and now() >= coalesce(p.opens_at, '-infinity') and now() <= coalesce(p.closes_at, 'infinity')
  where e.student_id = p_student and e.class_id = p_class;
  if v_enrolment is null then raise exception 'this class is not open for rating'; end if;
  if exists (select 1 from responses where period_id = v_period and enrolment_id = v_enrolment
             and status = 'submitted' and voided_at is null) then
    raise exception 'this form was already submitted';
  end if;
  if p_not_mine then
    insert into not_my_class (enrolment_id, period_id) values (v_enrolment, v_period) on conflict do nothing;
  else
    delete from not_my_class where enrolment_id = v_enrolment and period_id = v_period;
  end if;
end $$;

-- First sign-in, step 2: choose a password and agree to the privacy notice. Works once per claim.
create function claim_student(p_student int, p_password_hash text) returns int language sql as $$
  update students
    set password_hash = p_password_hash, claimed_at = now(), consent_at = now(), session_version = session_version + 1
    where id = p_student and claimed_at is null
    returning session_version;
$$;

-- Forgot password: same ID + birthdate check in server code, then a new password that ends every old session.
create function reset_student_password(p_student int, p_password_hash text) returns int language sql as $$
  update students
    set password_hash = p_password_hash, session_version = session_version + 1
    where id = p_student and claimed_at is not null
    returning session_version;
$$;

-- Logging out raises the version, which ends every copy of the session cookie at once.
create function bump_student_session(p_student int) returns int language sql as $$
  update students set session_version = session_version + 1 where id = p_student returning session_version;
$$;

-- SAO hijack recovery: back to unclaimed, every session ended. Voiding fake forms is a separate, reasoned step.
create function unclaim_student(p_student int, p_actor uuid) returns void language plpgsql as $$
begin
  update students set password_hash = null, claimed_at = null, consent_at = null, session_version = session_version + 1
    where id = p_student;
  if not found then raise exception 'student % not found', p_student; end if;
  perform audit(p_actor::text, 'student.reset_sign_in', p_student::text);
end $$;

-- A student can be deleted only if they never submitted a form (docs/SPEC.md > Records).
create function forbid_student_delete_after_submit() returns trigger language plpgsql as $$
begin
  if exists (select 1 from enrolments e join responses r on r.enrolment_id = e.id
             where e.student_id = old.id and r.status = 'submitted') then
    raise exception 'this student has submitted forms and cannot be deleted';
  end if;
  return old;
end $$;
create trigger students_delete_guard before delete on students
  for each row execute function forbid_student_delete_after_submit();
