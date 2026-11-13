-- Phase 2a: the platform fee becomes a ledger the vendor owes, plus the
-- vendor agreement.
--
-- The model the owner chose: the customer's money goes straight to the
-- vendor, the platform's cut is always calculated (and frozen onto the order
-- at checkout), and the vendor owes it to the platform under a signed
-- agreement. That makes two things essential:
--
--   1. a daily ledger of what each vendor owes and what they have paid, so
--      there is evidence if the relationship ever has to go legal;
--   2. a versioned agreement with a record of who accepted which version,
--      when, and from where.

begin;

-- "vendor_settlements" held the platform fee per order but was named as if
-- it were money owed *to* the vendor. Under the direct-to-vendor model the
-- platform collects the fee, so the table is renamed and the status
-- vocabulary follows: accrued -> settled.
alter table vendor_settlements rename to vendor_fee_ledger;

update vendor_fee_ledger set status = 'accrued' where status = 'pending';
update vendor_fee_ledger set status = 'settled' where status = 'paid';

alter table vendor_fee_ledger
  add column if not exists kind text not null default 'order_fee',
  add column if not exists plan text,
  add column if not exists rate numeric(6,3),
  add column if not exists order_total integer not null default 0,
  add column if not exists base_amount integer not null default 0,
  add column if not exists accrued_on date not null default current_date,
  add column if not exists reference text,
  add column if not exists note text,
  add column if not exists created_by integer references users(id) on delete set null;

create index if not exists vendor_fee_ledger_store_day_idx
  on vendor_fee_ledger (store_id, accrued_on desc);
create index if not exists vendor_fee_ledger_status_idx
  on vendor_fee_ledger (status);
create index if not exists vendor_fee_ledger_day_idx
  on vendor_fee_ledger (accrued_on desc);
-- one fee line per order: the accrual is idempotent
create unique index if not exists vendor_fee_ledger_order_key
  on vendor_fee_ledger (order_id)
  where order_id is not null and kind = 'order_fee';

-- money the vendor paid back to the platform
create table if not exists vendor_fee_payments (
  id serial primary key,
  store_id integer not null references stores(id) on delete cascade,
  amount integer not null,
  method text not null default 'mpesa',   -- mpesa | cash | bank | offset
  reference text,
  note text,
  received_at timestamptz not null default now(),
  recorded_by integer references users(id) on delete set null
);

create index if not exists vendor_fee_payments_store_idx
  on vendor_fee_payments (store_id, received_at desc);

-- ---------- the agreement ----------
create table if not exists agreement_versions (
  id serial primary key,
  version text not null unique,
  title text not null,
  body text not null,
  fee_schedule jsonb not null default '{}'::jsonb,
  effective_from timestamptz not null default now(),
  /* a draft is visible to admins but is not the version vendors are asked
     to accept — that stays gated until a lawyer has reviewed the wording */
  is_draft boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists vendor_agreements (
  id serial primary key,
  store_id integer not null references stores(id) on delete cascade,
  user_id integer not null references users(id) on delete cascade,
  version_id integer not null references agreement_versions(id),
  method text not null default 'click_through',  -- click_through | otp | witnessed
  typed_name text,
  /* sha256 of the exact text the vendor accepted, so the document cannot be
     edited afterwards without detection */
  document_hash text not null,
  accepted_at timestamptz not null default now(),
  accepted_ip text,
  accepted_user_agent text,
  revoked_at timestamptz,
  revoked_reason text
);

create unique index if not exists vendor_agreements_active
  on vendor_agreements (store_id) where revoked_at is null;
create index if not exists vendor_agreements_user_idx
  on vendor_agreements (user_id);

-- ---------- payment claim (customer says "I have paid") ----------
alter table order_payments
  add column if not exists pay_to text,
  add column if not exists claimed_at timestamptz,
  add column if not exists verification text not null default 'unconfirmed',
  add column if not exists confirmed_by integer references users(id) on delete set null,
  add column if not exists confirmed_at timestamptz,
  add column if not exists note text;

-- ---------- who the vendor is, for the agreement ----------
alter table stores
  add column if not exists legal_name text,
  add column if not exists registration_number text,
  add column if not exists fee_phone text;

commit;
