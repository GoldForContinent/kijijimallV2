-- Phase 1 of the Supabase Auth cutover.
-- public.users stays the profile/domain table (role, status, store, KYC);
-- auth.users becomes the identity/password source for linked accounts.

alter table public.users
  add column if not exists auth_user_id uuid unique;

create index if not exists users_auth_user_id_idx on public.users (auth_user_id);

-- Defence in depth. The app connects as the Postgres owner (bypasses RLS) and
-- the browser anon/authenticated roles already have no grants (0007), but RLS
-- means a future grant cannot accidentally expose password hashes or profiles.
alter table public.users enable row level security;
alter table public.auth_events enable row level security;

-- No policies on purpose: anon/authenticated must not read profiles through
-- PostgREST. Server code uses the direct Postgres connection instead.
