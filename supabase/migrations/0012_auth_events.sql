-- Authentication telemetry.
--
-- Backs login throttling and the failed-login / security event feed. Kept in
-- Postgres rather than process memory so the limit holds across serverless
-- instances.

begin;

create table if not exists auth_events (
  id serial primary key,
  identifier text not null,
  ip text,
  success boolean not null,
  user_id integer references users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists auth_events_identifier_idx on auth_events (identifier, created_at desc);
create index if not exists auth_events_ip_idx on auth_events (ip, created_at desc);
create index if not exists auth_events_created_idx on auth_events (created_at desc);

commit;
