-- Payment, payout and COD ledgers.
--
-- `payout_status:<storeId>` and `settled_cod:<riderId>` were overwritten
-- `settings` keys: no history, no references, nothing auditable. These three
-- tables are the durable ledger. They start empty and are written by the app.

begin;

create table if not exists order_payments (
  id serial primary key,
  order_id integer not null references orders(id) on delete cascade,
  provider text not null default 'mpesa',
  method text not null default 'stk',            -- stk | manual | cash | card
  amount integer not null default 0,
  status text not null default 'pending',        -- pending | paid | failed | refunded
  provider_ref text,
  till text,
  raw_payload jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists order_payments_order_idx on order_payments (order_id);
create index if not exists order_payments_status_idx on order_payments (status);
create index if not exists order_payments_created_idx on order_payments (created_at desc);

create table if not exists payouts (
  id serial primary key,
  store_id integer not null references stores(id) on delete cascade,
  period_start date,
  period_end date,
  amount integer not null default 0,
  method text not null default 'mpesa',
  reference text,
  status text not null default 'pending',        -- pending | paid | failed
  paid_at timestamptz,
  created_by integer references users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists payouts_store_idx on payouts (store_id);
create index if not exists payouts_status_idx on payouts (status);

create table if not exists cod_settlements (
  id serial primary key,
  rider_id integer not null references riders(id) on delete cascade,
  amount integer not null,
  method text not null default 'mpesa',
  reference text,
  settled_at timestamptz not null default now(),
  recorded_by integer references users(id) on delete set null
);

create index if not exists cod_settlements_rider_idx on cod_settlements (rider_id);

-- Carry over legacy settings keys, if this database ever had them.
insert into payouts (store_id, amount, status, paid_at)
select
  split_part(key, ':', 2)::integer,
  0,
  case when value = 'settled' then 'paid' else 'pending' end,
  case when value = 'settled' then now() else null end
from settings
where key like 'payout_status:%'
  and split_part(key, ':', 2) ~ '^[0-9]+$'
  and exists (select 1 from stores st where st.id = split_part(settings.key, ':', 2)::integer);

insert into cod_settlements (rider_id, amount)
select
  split_part(key, ':', 2)::integer,
  value::integer
from settings
where key like 'settled_cod:%'
  and split_part(key, ':', 2) ~ '^[0-9]+$'
  and value ~ '^[0-9]+$'
  and exists (select 1 from riders r where r.id = split_part(settings.key, ':', 2)::integer);

delete from settings where key like 'payout_status:%' or key like 'settled_cod:%';

commit;
