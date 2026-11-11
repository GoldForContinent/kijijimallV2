-- User management: verification, timed suspensions, forced password change,
-- and a soft-delete (anonymise) path that keeps order history intact.
--
-- The admin "User Management" tab needs more than `status`: a vendor can be
-- KYC-verified, a suspension can expire on its own, an admin-set temporary
-- password must be changed at first login, and a privacy request must be able
-- to strip PII without deleting the orders the account placed.

begin;

alter table users
  add column if not exists is_verified boolean not null default false,
  add column if not exists verified_at timestamptz,
  add column if not exists verified_by integer references users(id) on delete set null,
  /* when a suspension ends on its own (null = indefinite) */
  add column if not exists suspended_until timestamptz,
  /* set when an admin hands out a temporary password */
  add column if not exists must_change_password boolean not null default false,
  /* set when the account was soft-deleted and its PII was stripped */
  add column if not exists anonymised_at timestamptz,
  add column if not exists deleted_at timestamptz;

create index if not exists users_status_idx on users (status);
create index if not exists users_role_idx on users (role);
create index if not exists users_last_login_idx on users (last_login_at desc);
create index if not exists users_created_idx on users (created_at desc);

commit;
