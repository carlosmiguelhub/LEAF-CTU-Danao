-- PRACTICE DATABASE ONLY: `pnpm practice:reset-forms` (see HOW-TO-RUN.md).
-- Deletes every evaluation period and every form (answers, comments, "not my class" marks), so the demo can
-- start again from "Create period". Keeps imports (students, instructors, classes...), admin accounts,
-- settings and the audit log. Not a migration: it never runs on its own.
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

alter table responses disable trigger responses_x_lock;
alter table answers disable trigger answers_lock;
alter table comments disable trigger comments_lock;

delete from comments;
delete from answers;
delete from responses;
delete from not_my_class;
delete from period_classes;
delete from evaluation_periods; -- period_colleges go with them

alter table responses enable trigger responses_x_lock;
alter table answers enable trigger answers_lock;
alter table comments enable trigger comments_lock;

commit;
