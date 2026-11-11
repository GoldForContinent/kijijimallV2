-- Real, append-only admin audit log.
--
-- The old implementation kept every entry in one `settings.audit_log` JSON
-- string: capped at 500 rows, not queryable, lost entries when two admins
-- wrote at once, and was not tamper-evident at all. This table replaces it.

begin;

create table if not exists admin_audit_log (
  id serial primary key,
  actor_id integer references users(id) on delete set null,
  actor_name text not null,
  action text not null,
  target_type text not null,
  target_id integer,
  meta jsonb not null default '{}'::jsonb,
  ip text,
  user_agent text,
  created_at timestamptz not null default now()
);

create index if not exists admin_audit_log_created_at_idx on admin_audit_log (created_at desc);
create index if not exists admin_audit_log_actor_idx on admin_audit_log (actor_id);
create index if not exists admin_audit_log_target_idx on admin_audit_log (target_type, target_id);

-- Move any legacy entries across, then drop the blob.
do $$
declare
  legacy text;
begin
  select value into legacy from settings where key = 'audit_log';
  if legacy is null then
    return;
  end if;

  begin
    insert into admin_audit_log (actor_name, action, target_type, target_id, meta, created_at)
    select
      coalesce(e ->> 'actor', 'system'),
      coalesce(e ->> 'action', 'unknown'),
      coalesce(e ->> 'target', 'unknown'),
      nullif(e ->> 'targetId', '')::integer,
      coalesce(e -> 'meta', '{}'::jsonb),
      coalesce((e ->> 'at')::timestamptz, now())
    from jsonb_array_elements(legacy::jsonb) as e;

    delete from settings where key = 'audit_log';
  exception when others then
    -- Never block the migration on a malformed legacy blob.
    raise notice 'admin_audit_log backfill skipped: %', sqlerrm;
  end;
end $$;

commit;
