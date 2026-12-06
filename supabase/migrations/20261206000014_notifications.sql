-- Notifications (docs/plans/notifications.md): the bell list on every student page, and web push to phones
-- that allowed it. Reached only by the server (service role), like every other table.

-- One row per phone or browser that turned reminders on. The endpoint is the push service's address for that
-- browser; it moves to whichever student turns reminders on there last (a shared phone).
create table push_subscriptions (
  id bigserial primary key,
  student_id int not null references students on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);
create index push_subscriptions_student on push_subscriptions (student_id);

-- The bell's list, and the record of what was sent. `key` makes each message once per student and period
-- ('open', 'two_days', 'last_day', 'receipt'); the SAO's manual reminders carry their own time in the key.
create table student_notifications (
  id bigserial primary key,
  student_id int not null references students on delete cascade,
  period_id int not null references evaluation_periods on delete cascade,
  key text not null check (char_length(key) <= 60),
  kind text not null check (kind in ('open', 'two_days', 'last_day', 'receipt', 'sao_reminder')),
  title text not null check (char_length(title) between 1 and 80),
  body text not null check (char_length(body) between 1 and 200),
  link text not null check (link ~ '^/[a-z/]*$'),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  pushed_at timestamptz,
  unique (student_id, period_id, key)
);
create index student_notifications_list on student_notifications (student_id, created_at desc);
create index student_notifications_unpushed on student_notifications (created_at) where pushed_at is null;

alter table push_subscriptions enable row level security;
alter table student_notifications enable row level security;
revoke all on push_subscriptions, student_notifications from public, anon, authenticated;
revoke all on sequence push_subscriptions_id_seq, student_notifications_id_seq from public, anon, authenticated;

-- Resetting a student's sign-in also stops reminders to the phones they had: the next person to use that phone
-- must not get this student's reminders.
create or replace function forget_push_on_reset() returns trigger language plpgsql as $$
begin
  if new.session_version is distinct from old.session_version and new.claimed_at is null then
    delete from push_subscriptions where student_id = new.id;
  end if;
  return new;
end $$;
create trigger students_forget_push after update of session_version on students
  for each row execute function forget_push_on_reset();
revoke execute on function forget_push_on_reset() from public, anon, authenticated;
