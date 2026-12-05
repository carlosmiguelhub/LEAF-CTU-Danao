-- Phase 10: results, instructor detail, PDF reports.
-- Sums and counts only: src/modules/sast turns them into means (no rounding here). Nothing returns which student
-- gave which answer; comments come back as text alone, in random order.
-- Instructor details come from the snapshot frozen at close (else the record as it is now, while open), so a
-- later edit to a name or college never changes a closed period's report.

-- Every instructor with a class in the period: name, rank and their own college (the per-college report goes to
-- that college's dean), plus the programs of the sections they taught, for the Results program filter.
create function period_result_instructors(p_period int)
returns table (instructor_id int, last_name text, first_name text, middle_initial text, academic_rank text,
               college_id smallint, college_code text, college_name text, program_ids smallint[])
language sql stable as $$
  with snap as (
    select pc.class_id, coalesce(pc.snapshot, class_snapshot(pc.class_id)) as s
    from period_classes pc
    where pc.period_id = p_period
  )
  select (s->>'instructor_id')::int,
         min(s->>'last_name'), min(s->>'first_name'), min(s->>'middle_initial'), min(s->>'academic_rank'),
         min(co.id), min(co.code), min(co.name),
         array_agg(distinct se.program_id order by se.program_id)
  from snap
  join classes c on c.id = snap.class_id
  join sections se on se.id = c.section_id
  left join colleges co on co.id = (s->>'instructor_college_id')::smallint
  group by (s->>'instructor_id')::int;
$$;

-- One instructor's classes in the period, with students due (not "not my class") and forms submitted.
create function period_instructor_classes(p_period int, p_instructor int)
returns table (class_id int, course_code text, subject_title text, section text, due int, submitted int)
language sql stable as $$
  with mine as (
    select pc.class_id, coalesce(pc.snapshot, class_snapshot(pc.class_id)) as s
    from period_classes pc
    where pc.period_id = p_period
      and (coalesce(pc.snapshot, class_snapshot(pc.class_id))->>'instructor_id')::int = p_instructor
  )
  select m.class_id, m.s->>'course_code', m.s->>'subject_title', m.s->>'section',
         (count(e.id) filter (where nm.enrolment_id is null))::int,
         (count(e.id) filter (where nm.enrolment_id is null and r.status = 'submitted'))::int
  from mine m
  left join enrolments e on e.class_id = m.class_id
  left join not_my_class nm on nm.enrolment_id = e.id and nm.period_id = p_period
  left join responses r on r.period_id = p_period and r.enrolment_id = e.id and r.class_id = m.class_id
                        and r.voided_at is null
  group by m.class_id, m.s;
$$;

-- The counted forms (submitted, not voided) of one instructor's classes in the period.
create function period_instructor_forms(p_period int, p_instructor int)
returns table (response_id uuid, class_id int)
language sql stable as $$
  select r.id, r.class_id
  from responses r
  join period_classes pc on pc.period_id = r.period_id and pc.class_id = r.class_id
  where r.period_id = p_period and r.status = 'submitted' and r.voided_at is null
    and (coalesce(pc.snapshot, class_snapshot(pc.class_id))->>'instructor_id')::int = p_instructor;
$$;

-- Part sums per class, for the per-class breakdown.
create function period_class_sums(p_period int, p_instructor int)
returns table (class_id int, part smallint, forms int, score_sum int, answers int)
language sql stable as $$
  select f.class_id, qi.part, count(distinct f.response_id)::int, sum(a.score)::int, count(*)::int
  from period_instructor_forms(p_period, p_instructor) f
  join answers a on a.response_id = f.response_id
  join questionnaire_items qi on qi.item_no = a.item_no
  group by f.class_id, qi.part;
$$;

-- Item sums over all the instructor's counted forms, for the 30 item means.
create function period_item_sums(p_period int, p_instructor int)
returns table (item_no smallint, forms int, score_sum int)
language sql stable as $$
  select a.item_no, count(*)::int, sum(a.score)::int
  from period_instructor_forms(p_period, p_instructor) f
  join answers a on a.response_id = f.response_id
  group by a.item_no;
$$;

-- IV. Comments on counted forms: the text only, in random order (docs/SPEC.md > Consolidated report).
create function period_instructor_comments(p_period int, p_instructor int)
returns table (body text)
language sql volatile as $$
  select c.body
  from period_instructor_forms(p_period, p_instructor) f
  join comments c on c.response_id = f.response_id
  order by random();
$$;

-- New functions: only the service role may call them (20261205000004_security.sql set the defaults).
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
