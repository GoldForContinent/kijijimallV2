-- Vendor-direct checkout: store payment destinations and customer payment reference.

alter table stores
  add column if not exists payment_provider text not null default 'till',
  add column if not exists paybill_number text,
  add column if not exists payment_account_number text,
  add column if not exists payment_bank_name text,
  add column if not exists payment_account_name text,
  add column if not exists payment_instructions text;

do $$
begin
  alter table stores
    add constraint stores_payment_provider_check
    check (payment_provider in ('till', 'paybill', 'bank'));
exception
  when duplicate_object then null;
end $$;

alter table orders
  add column if not exists payment_reference text;

insert into settings (key, value)
values ('pay_on_delivery_enabled', 'false')
on conflict (key) do nothing;

-- Existing stores can receive M-Pesa on their public phone number. Keep that
-- as the initial till so checkout has a real destination until the vendor
-- updates their payment details.
update stores
set
  mpesa_till = coalesce(nullif(mpesa_till, ''), nullif(phone, '')),
  payment_account_name = coalesce(nullif(payment_account_name, ''), name)
where nullif(mpesa_till, '') is null
   or nullif(payment_account_name, '') is null;
