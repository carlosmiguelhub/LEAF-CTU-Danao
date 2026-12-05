-- Phase 6: student sign-in. Turnstile is asked for once failures pile up, so the server needs the count.

-- Failures still counting on a key: those in a running lock or inside the window; 0 once either has passed.
create function throttle_failures(p_key text, p_window_minutes int default 15) returns int
  language sql stable as $$
  select coalesce((
    select case
      when locked_until > now() then failures
      when locked_until is not null then 0
      when first_failed_at > now() - make_interval(mins => p_window_minutes) then failures
      else 0 end
    from login_attempts where key = p_key), 0);
$$;

revoke execute on function throttle_failures(text, int) from public, anon, authenticated;
grant execute on function throttle_failures(text, int) to service_role;
