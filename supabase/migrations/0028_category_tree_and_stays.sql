-- Two-level shop sections and short-stay housing.
--
-- 1. store_categories gains a nullable parent_id so a vendor can group shelves
--    inside an aisle ("Drinks" → "Wines", "Spirits"). Existing rows become
--    top-level aisles, so the migration is safe to run on live data.
-- 2. housing learns the difference between a monthly rental and an Airbnb-style
--    short stay, and gains an owner-controlled pause flag.
-- 3. viewing_requests carry short-stay dates and a kind, so one landlord inbox
--    handles both "come and see the house" and "book these nights".

alter table store_categories
  add column if not exists parent_id integer
    references store_categories(id) on delete cascade;

create index if not exists store_categories_parent_idx
  on store_categories (store_id, parent_id, sort_order);

alter table housing
  add column if not exists listing_type text not null default 'rent'
    check (listing_type in ('rent', 'stay')),
  add column if not exists nightly_rate integer,
  add column if not exists min_nights integer not null default 1,
  add column if not exists cleaning_fee integer not null default 0,
  add column if not exists max_guests integer,
  add column if not exists is_active boolean not null default true;

alter table viewing_requests
  add column if not exists kind text not null default 'viewing'
    check (kind in ('viewing', 'booking')),
  add column if not exists check_in text,
  add column if not exists check_out text,
  add column if not exists guests integer;

-- Seed the two-level starters into business types that still carry the old
-- flat defaults. The guard means an admin's edited starter list is never
-- overwritten, and this only affects future signups (existing stores keep the
-- sections they already have).
update business_types
set starter_categories = '["Groceries > Staples","Groceries > Snacks","Groceries > Fresh","Drinks > Soda & water","Drinks > Beers","Drinks > Wines & spirits","Household > Cleaning","Household > Baby & paper","Personal Care"]'::jsonb
where slug = 'minimart'
  and starter_categories = '["Groceries","Drinks","Household","Personal Care"]'::jsonb;

update business_types
set starter_categories = '["Snacks","Drinks > Soda","Drinks > Beers","Household"]'::jsonb
where slug = 'duka'
  and starter_categories = '["Snacks","Drinks","Household"]'::jsonb;

update business_types
set starter_categories = '["Water > Bottled","Water > Dispensers","Sodas","Juices"]'::jsonb
where slug = 'water-shop'
  and starter_categories = '["Water","Sodas","Juices"]'::jsonb;

update business_types
set starter_categories = '["Starters","Mains","Drinks > Soda","Drinks > Hot drinks"]'::jsonb
where slug = 'restaurant'
  and starter_categories = '["Starters","Mains","Drinks"]'::jsonb;
