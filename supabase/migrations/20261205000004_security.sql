-- Deny by default. RLS on every table with NO policies, so a leaked anon key reads and writes nothing.
-- Only the service role (server code in src/lib/db/server.ts) touches the data. Never add an anon policy.

do $$
declare
  t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
  end loop;
end $$;

-- Belt and braces: the browser roles get no table privileges at all.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;

-- The server only reads and writes rows; it keeps nothing else.
revoke truncate, references, trigger on all tables in schema public from service_role;

-- Functions: nobody but the service role may call them.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
