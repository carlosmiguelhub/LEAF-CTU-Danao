-- Phase 7: what the student side reads. Writes (save answer, comment, submit, not my class) are in
-- 20261205000003_rules.sql. Neither function ever returns a score.

-- My forms: every class the student rates in the open period (inside its dates), with the form's status.
create function student_my_forms(p_student int)
  returns table (class_id int, course_code text, title text, instructor_last text, instructor_first text,
                 instructor_mi text, section text, status text, answered int)
  language sql stable as $$
  select c.id, sub.course_code, sub.title, i.last_name, i.first_name, i.middle_initial, sec.code,
    case when n.enrolment_id is not null then 'not_mine'
         when r.status = 'submitted' then 'done'
         when r.id is not null then 'in_progress'
         else 'not_started' end,
    case when r.status = 'submitted' then 30
         else coalesce((select count(*)::int from answers a where a.response_id = r.id), 0) end
  from enrolments e
  join period_classes pc on pc.class_id = e.class_id
  join evaluation_periods p on p.id = pc.period_id and p.status = 'open'
    and now() >= coalesce(p.opens_at, '-infinity') and now() <= coalesce(p.closes_at, 'infinity')
  join classes c on c.id = e.class_id
  join subjects sub on sub.id = c.subject_id
  join instructors i on i.id = c.instructor_id
  join sections sec on sec.id = c.section_id
  left join not_my_class n on n.enrolment_id = e.id and n.period_id = p.id
  left join responses r on r.period_id = p.id and r.enrolment_id = e.id and r.voided_at is null
  where e.student_id = p_student
  order by i.last_name, i.first_name, sub.course_code, sec.code;
$$;

-- One form for the rating screen, or null when it isn't open to this student (not enrolled, period closed,
-- marked "not my class"). The student's own answers and comment come back only while unsubmitted.
create function student_form_state(p_student int, p_class int) returns jsonb language plpgsql stable as $$
declare
  f record;
  r responses;
begin
  select * into f from student_open_form(p_student, p_class);
  if not found then return null; end if;
  select * into r from responses
    where period_id = f.period_id and enrolment_id = f.enrolment_id and voided_at is null;
  return jsonb_build_object(
    'status', case when r.status = 'submitted' then 'done' when r.id is not null then 'in_progress' else 'not_started' end,
    'answers', case when r.status = 'submitted' then '{}'::jsonb
                    else coalesce((select jsonb_object_agg(item_no, score) from answers where response_id = r.id), '{}'::jsonb) end,
    'comment', case when r.status = 'submitted' then null
                    else (select body from comments where response_id = r.id) end,
    'class', (select jsonb_build_object('course_code', sub.course_code, 'title', sub.title, 'section', sec.code,
                                        'last_name', i.last_name, 'first_name', i.first_name,
                                        'middle_initial', i.middle_initial)
              from classes c
              join subjects sub on sub.id = c.subject_id
              join instructors i on i.id = c.instructor_id
              join sections sec on sec.id = c.section_id
              where c.id = p_class));
end $$;

revoke execute on function student_my_forms(int), student_form_state(int, int) from public, anon, authenticated;
grant execute on function student_my_forms(int), student_form_state(int, int) to service_role;
