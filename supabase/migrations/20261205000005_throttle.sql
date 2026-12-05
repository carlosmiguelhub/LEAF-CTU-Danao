-- Sign-in lockouts (docs/SPEC.md > Sign-in security), counted in login_attempts.
-- One row per key: 'admin:<email>:<ip>', 'admin-ip:<ip>', 'totp:<user id>', and the student keys in Phase 6.
-- Failures count inside a window that starts at the first failure; reaching the limit locks the key.
-- Done in SQL so two parallel tries can't both slip under the limit.

-- The latest lock still running among the keys, or null.
create function throttle_locked(p_keys text[]) returns timestamptz
  language sql stable as $$
  select max(locked_until) from login_attempts where key = any(p_keys) and locked_until > now();
$$;

-- Count one failure on a key. Returns locked_until when this failure (or an earlier one) locked it, else null.
create function throttle_fail(p_key text, p_max int, p_window_minutes int default 15, p_lock_minutes int default 15)
  returns timestamptz
  language plpgsql as $$
declare
  r login_attempts;
begin
  if p_max < 1 or p_window_minutes < 1 or p_lock_minutes < 1 then
    raise exception 'throttle limits must be positive';
  end if;

  insert into login_attempts as la (key, failures, first_failed_at)
  values (p_key, 1, now())
  on conflict (key) do update set
    -- A finished lock or an expired window starts the count again.
    failures = case
      when la.locked_until is not null and la.locked_until <= now() then 1
      when la.locked_until is null and la.first_failed_at <= now() - make_interval(mins => p_window_minutes) then 1
      else la.failures + 1 end,
    first_failed_at = case
      when la.locked_until is not null and la.locked_until <= now() then now()
      when la.locked_until is null and la.first_failed_at <= now() - make_interval(mins => p_window_minutes) then now()
      else la.first_failed_at end,
    locked_until = case when la.locked_until > now() then la.locked_until end
  returning * into r;

  if r.locked_until is null and r.failures >= p_max then
    update login_attempts set locked_until = now() + make_interval(mins => p_lock_minutes)
      where key = p_key
      returning locked_until into r.locked_until;
  end if;
  return r.locked_until;
end $$;

-- A right answer forgets that key's failures (not the per-IP ones: those only expire).
create function throttle_clear(p_key text) returns void
  language sql as $$
  delete from login_attempts where key = p_key;
$$;

-- Housekeeping: rows with nothing left to remember. Safe to run any time.
create function throttle_prune() returns int
  language sql as $$
  with gone as (
    delete from login_attempts
    where coalesce(locked_until, first_failed_at + interval '1 day') < now()
    returning 1
  )
  select count(*)::int from gone;
$$;

revoke execute on function throttle_locked(text[]), throttle_fail(text, int, int, int), throttle_clear(text),
  throttle_prune() from public, anon, authenticated;
grant execute on function throttle_locked(text[]), throttle_fail(text, int, int, int), throttle_clear(text),
  throttle_prune() to service_role;
