-- The completion receipt (docs/plans/completion-receipt.md): a student's latest period that has started
-- (open and past its start, or closed) and in which they have a class, with each class's form status and
-- submission time. The server turns it into the receipt and its code. Never returns a score or an answer.
-- Null when the student has no class in any such period.

create function student_receipt(p_student int) returns jsonb language sql stable as $$
  with period as (
    select p.id, p.status, s.academic_year, s.term
    from evaluation_periods p
    join semesters s on s.id = p.semester_id
    where (p.status = 'closed'
           or (p.status = 'open' and now() >= coalesce(p.opens_at, '-infinity')))
      and exists (
        select 1 from enrolments e
        join period_classes pc on pc.class_id = e.class_id and pc.period_id = p.id
        where e.student_id = p_student)
    order by coalesce(p.opened_at, p.created_at) desc, p.id desc
    limit 1
  )
  select jsonb_build_object(
    'period_id', p.id,
    'period_status', p.status,
    'academic_year', p.academic_year,
    'term', p.term,
    'classes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'class_id', c.id,
        'course_code', sub.course_code,
        'title', sub.title,
        'section', sec.code,
        'last_name', i.last_name,
        'first_name', i.first_name,
        'middle_initial', i.middle_initial,
        'status', case when n.enrolment_id is not null then 'not_mine'
                       when r.status = 'submitted' then 'done'
                       when r.id is not null then 'in_progress'
                       else 'not_started' end,
        'response_id', case when r.status = 'submitted' then r.id end,
        'submitted_at', r.submitted_at
      ) order by i.last_name, i.first_name, sub.course_code, sec.code)
      from enrolments e
      join period_classes pc on pc.class_id = e.class_id and pc.period_id = p.id
      join classes c on c.id = e.class_id
      join subjects sub on sub.id = c.subject_id
      join instructors i on i.id = c.instructor_id
      join sections sec on sec.id = c.section_id
      left join not_my_class n on n.enrolment_id = e.id and n.period_id = p.id
      left join responses r on r.period_id = p.id and r.enrolment_id = e.id and r.voided_at is null
      where e.student_id = p_student), '[]'::jsonb)
  )
  from period p;
$$;

revoke execute on function student_receipt(int) from public, anon, authenticated;
grant execute on function student_receipt(int) to service_role;
