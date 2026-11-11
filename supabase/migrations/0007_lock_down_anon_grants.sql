-- Lock down PostgREST access. The app talks to Postgres directly through
-- DATABASE_URL, so the browser-facing anon/authenticated roles have no reason
-- to read or write these tables. With RLS off and these grants in place, a
-- leaked Supabase anon key would expose every user, order and prescription.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

-- Keep future tables locked down too.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;

-- Remove the leftover test admin account (AGENTS.md: delete test users after testing).
delete from users where username in ('admintest01', 'prodtest01');
