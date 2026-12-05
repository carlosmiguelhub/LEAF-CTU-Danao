-- Phase 9: dashboard, progress, problem reports, settings.
-- Counts only: nothing here returns one student's answers. Instructor part sums feed src/modules/sast.

-- ---------------------------------------------------------------------------------------------------------------
-- Problem reports
-- ---------------------------------------------------------------------------------------------------------------

-- The student picks what it is about (report_a_problem design); null for reports sent before this existed.
alter table problem_reports
  add column category text check (category in ('missing_class', 'wrong_instructor', 'progress', 'app', 'sign_in', 'other'));

-- A student's note to the SAO. At most 5 an hour from one device (hashed IP), and 5 an hour from one signed-in
-- student whatever the device. The advisory lock makes two quick sends from one device count one after the other.
create function submit_problem_report(p_student int, p_typed text, p_page text, p_message text, p_category text,
  p_ip_key text) returns int language plpgsql as $$
declare
  n int;
  id int;
begin
  perform pg_advisory_xact_lock(hashtext('problem:' || coalesce(p_ip_key, '')));
  select count(*) into n from problem_reports
  where created_at > now() - interval '1 hour'
    and (ip_key = p_ip_key or (p_student is not null and student_id = p_student));
  if n >= 5 then raise exception 'too many problem reports: try again later'; end if;
  insert into problem_reports (student_id, typed_student_id, page, message, category, ip_key)
  values (p_student, nullif(btrim(p_typed), ''), p_page, btrim(p_message), p_category, p_ip_key)
  returning problem_reports.id into id;
  return id;
end $$;

-- Mark solved, or open again.
create function set_problem_report_solved(p_report int, p_solved boolean, p_actor uuid) returns void
language plpgsql as $$
begin
  perform admin_check(p_actor);
  update problem_reports
  set solved_at = case when p_solved then coalesce(solved_at, now()) end,
      solved_by = case when p_solved then coalesce(solved_by, p_actor) end
  where id = p_report;
  if not found then raise exception 'problem report % not found', p_report; end if;
  perform audit(p_actor::text, case when p_solved then 'problem.solve' else 'problem.reopen' end, p_report::text);
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- Progress: one row per student per section they have classes in this period. Forms, never answers.
-- ---------------------------------------------------------------------------------------------------------------

create function period_progress_rows(p_period int)
returns table (student_id int, section_id int, due int, submitted int, started int, not_mine int, claimed boolean)
language sql stable as $$
  select e.student_id,
         c.section_id,
         count(*) filter (where nm.enrolment_id is null)::int,
         count(*) filter (where nm.enrolment_id is null and r.status = 'submitted')::int,
         count(*) filter (where nm.enrolment_id is null and r.status = 'in_progress')::int,
         count(*) filter (where nm.enrolment_id is not null)::int,
         bool_or(st.claimed_at is not null)
  from period_classes pc
  join classes c on c.id = pc.class_id
  join enrolments e on e.class_id = pc.class_id
  join students st on st.id = e.student_id
  left join not_my_class nm on nm.enrolment_id = e.id and nm.period_id = p_period
  left join responses r on r.period_id = p_period and r.enrolment_id = e.id and r.voided_at is null
  where pc.period_id = p_period
  group by e.student_id, c.section_id;
$$;

-- Forms per instructor (all their classes in the period). Names as frozen at close, else as they are now.
create function period_instructor_progress(p_period int)
returns table (instructor_id int, last_name text, first_name text, middle_initial text, college_code text,
               classes int, due int, submitted int, not_mine int)
language sql stable as $$
  with per_class as (
    select pc.class_id,
           coalesce(pc.snapshot, class_snapshot(pc.class_id)) as snap,
           count(e.id) filter (where nm.enrolment_id is null) as due,
           count(e.id) filter (where nm.enrolment_id is null and r.status = 'submitted') as submitted,
           count(e.id) filter (where nm.enrolment_id is not null) as not_mine
    from period_classes pc
    left join enrolments e on e.class_id = pc.class_id
    left join not_my_class nm on nm.enrolment_id = e.id and nm.period_id = p_period
    left join responses r on r.period_id = p_period and r.enrolment_id = e.id and r.voided_at is null
    where pc.period_id = p_period
    group by pc.class_id, pc.snapshot
  )
  select (snap->>'instructor_id')::int,
         min(snap->>'last_name'), min(snap->>'first_name'), min(snap->>'middle_initial'),
         min(co.code),
         count(*)::int, sum(due)::int, sum(submitted)::int, sum(not_mine)::int
  from per_class
  left join colleges co on co.id = (snap->>'instructor_college_id')::smallint
  group by (snap->>'instructor_id')::int;
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Results input: each instructor's part sums over counted forms (submitted, not voided). src/modules/sast turns
-- these into means; no rounding happens here.
-- ---------------------------------------------------------------------------------------------------------------

create function period_instructor_sums(p_period int)
returns table (instructor_id int, part smallint, forms int, score_sum int, answers int)
language sql stable as $$
  select (coalesce(pc.snapshot, class_snapshot(pc.class_id))->>'instructor_id')::int,
         qi.part,
         count(distinct r.id)::int,
         sum(a.score)::int,
         count(*)::int
  from responses r
  join period_classes pc on pc.period_id = r.period_id and pc.class_id = r.class_id
  join answers a on a.response_id = r.id
  join questionnaire_items qi on qi.item_no = a.item_no
  where r.period_id = p_period and r.status = 'submitted' and r.voided_at is null
  group by 1, 2;
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Settings and SAO accounts
-- ---------------------------------------------------------------------------------------------------------------

create function set_setting(p_key text, p_value jsonb, p_actor uuid) returns void language plpgsql as $$
begin
  perform admin_check(p_actor);
  if p_key = 'student_sign_in_method' and p_value not in ('"birthdate"'::jsonb, '"last_name"'::jsonb) then
    raise exception 'unknown sign-in method %', p_value;
  end if;
  insert into settings (key, value, updated_at, updated_by) values (p_key, p_value, now(), p_actor)
  on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = p_actor;
  perform audit(p_actor::text, 'setting.change', p_key, jsonb_build_object('value', p_value));
end $$;

-- Remove another SAO's admins row (the server then deletes the sign-in). LEAF keeps at least 2 accounts, so a
-- lost phone never locks everyone out; the lock makes two removals at once count one after the other.
create function remove_admin(p_target uuid, p_actor uuid) returns void language plpgsql as $$
declare
  who text;
begin
  perform admin_check(p_actor);
  if p_target = p_actor then raise exception 'you can''t remove your own account'; end if;
  lock table admins in share row exclusive mode;
  if (select count(*) from admins) <= 2 then
    raise exception 'LEAF needs at least 2 SAO accounts: add another before removing this one';
  end if;
  delete from admins where user_id = p_target returning email into who;
  if who is null then raise exception 'SAO account not found'; end if;
  perform audit(p_actor::text, 'admin.remove', who);
end $$;

-- New functions: only the service role may call them (20261205000004_security.sql set the defaults).
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
