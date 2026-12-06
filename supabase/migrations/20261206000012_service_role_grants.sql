-- The server (service_role) reads and writes rows in every table, view and sequence.
-- Newer Supabase projects no longer grant this by default, so it is granted here, for
-- existing objects and for any created later. Browser roles (anon, authenticated) still
-- get nothing: see 20261205000004_security.sql.

grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;
