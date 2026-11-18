-- Admin-controlled bias for the fair hot-deal rotation. Does not affect the
-- store directory, search, or a store's own catalogue.
alter table public.stores
  add column if not exists deal_weight integer not null default 100;

update public.stores set deal_weight = 100 where deal_weight is null;
