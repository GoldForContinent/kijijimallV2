-- Account status, login telemetry, and the order -> user link.
--
-- Until now `orders` had no `user_id` (identity was a free-text phone), and
-- `users` had no way to suspend/ban an account. Both are prerequisites for
-- the User Management tab and for honest customer analytics.

begin;

alter table users
  add column if not exists status text not null default 'active',
  add column if not exists status_reason text,
  add column if not exists status_changed_at timestamptz,
  add column if not exists last_login_at timestamptz,
  add column if not exists last_failed_login_at timestamptz,
  add column if not exists failed_login_count integer not null default 0;

do $$
begin
  alter table users add constraint users_status_check
    check (status in ('active', 'suspended', 'banned', 'deleted'));
exception when duplicate_object then null;
end $$;

-- One account per phone number, however it was typed (0722…, +254722…, 254722…).
create unique index if not exists users_phone_normalised_key
  on users ((right(regexp_replace(phone, '\D', '', 'g'), 9)));

alter table orders
  add column if not exists user_id integer references users(id) on delete set null;

create index if not exists orders_user_id_idx on orders (user_id);

-- Link historic orders to accounts by the last 9 digits of the phone.
update orders o
set user_id = u.id
from users u
where o.user_id is null
  and right(regexp_replace(o.customer_phone, '\D', '', 'g'), 9)
    = right(regexp_replace(u.phone, '\D', '', 'g'), 9);

commit;
