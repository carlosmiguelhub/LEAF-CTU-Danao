-- PRACTICE DATABASE ONLY: `pnpm practice:reset-students` (see HOW-TO-RUN.md).
-- Makes every student "not activated" again, so the demo can practise Activate (Student ID + birthdate,
-- then a new password). Ends their sessions and clears failed sign-in counts and lockouts.
-- Keeps the students themselves, their birthdates, sections and classes.
begin;

do $$
declare
  n int := (select count(*) from students);
begin
  if n > 200 then
    raise exception 'Refused: % students looks like a real student list. This reset is for the practice database only.', n;
  end if;
end $$;

update students
   set password_hash = null, claimed_at = null, consent_at = null, session_version = session_version + 1;
delete from login_attempts;

commit;
