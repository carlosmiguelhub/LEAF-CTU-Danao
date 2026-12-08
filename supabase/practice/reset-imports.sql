-- PRACTICE DATABASE ONLY: `pnpm practice:reset-imports` (see HOW-TO-RUN.md).
-- Deletes everything the Imports page brings in: students, instructors, subjects, sections, classes,
-- enrolments and the import history. Every evaluation period and form goes too (they hang off the classes).
-- Keeps colleges, programs, semesters, admin accounts (and their 2FA), settings, problem reports (unnamed
-- once their student is gone) and the audit log, so the demo can start again from Imports.
-- Not a migration: it never runs on its own.
--
-- Submitted forms are locked by triggers so results can't be changed. Those triggers are switched off only
-- inside this transaction; if anything fails, nothing changes and the locks stay on.
begin;

do $$
declare
  n int := (select count(*) from students);
begin
  if n > 200 then
    raise exception 'Refused: % students looks like a real student list. This reset is for the practice database only.', n;
  end if;
end $$;

-- 1. Periods and forms, as reset-forms.sql does.
alter table responses disable trigger responses_x_lock;
alter table answers disable trigger answers_lock;
alter table comments disable trigger comments_lock;

delete from comments;
delete from answers;
delete from responses;
delete from not_my_class;
delete from period_classes;
delete from evaluation_periods; -- period_colleges and student_notifications go with them

alter table responses enable trigger responses_x_lock;
alter table answers enable trigger answers_lock;
alter table comments enable trigger comments_lock;

-- 2. What the imports made, children first.
delete from enrolments;
delete from student_sections;
delete from students; -- push_subscriptions go with them; problem reports keep their text, unnamed
delete from classes;
delete from sections;
delete from subjects;
delete from instructors;
delete from import_batches;

-- Failed student sign-in counts and lockouts belonged to the students just deleted.
delete from login_attempts where key like 'student%';

commit;
