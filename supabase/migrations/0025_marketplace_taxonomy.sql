-- Admin-managed marketplace taxonomy and trending signals.
-- Categories can nest to any depth, so new marketplace/services categories are
-- added in the admin panel without a code change or a deploy.

create table if not exists marketplace_categories (
  id serial primary key,
  parent_id integer references marketplace_categories(id) on delete set null,
  kind text not null default 'item' check (kind in ('item', 'service')),
  name text not null,
  slug text not null unique,
  description text,
  icon text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  attributes jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists marketplace_categories_parent_idx
  on marketplace_categories (parent_id, sort_order);
create index if not exists marketplace_categories_kind_idx
  on marketplace_categories (kind, is_active);

alter table listings
  add column if not exists category_id integer references marketplace_categories(id) on delete set null,
  add column if not exists boosted boolean not null default false,
  add column if not exists boost_expires_at timestamptz,
  add column if not exists like_count integer not null default 0,
  add column if not exists view_count integer not null default 0,
  add column if not exists attributes jsonb not null default '{}'::jsonb;

create index if not exists listings_category_id_idx on listings (category_id);
create index if not exists listings_trending_idx
  on listings (is_active, zone_id, boosted desc, like_count desc, created_at desc);

-- Seed a useful starting tree. Future additions happen in the admin panel.
insert into marketplace_categories (parent_id, kind, name, slug, sort_order, description, attributes)
values
  (null, 'item', 'Property', 'property', 10, 'Houses, plots and commercial property.', '["Property type","Bedrooms","Bathrooms","Furnishing"]'::jsonb),
  (null, 'item', 'Phones & Tablets', 'phones-tablets', 20, 'Phones, tablets and accessories.', '["Brand","Storage","Condition","Network"]'::jsonb),
  (null, 'item', 'Electronics', 'electronics', 30, 'TV, audio, computers and appliances.', '["Brand","Condition"]'::jsonb),
  (null, 'item', 'Vehicles', 'vehicles', 40, 'Cars, motorcycles and bicycles.', '["Make","Year","Condition"]'::jsonb),
  (null, 'item', 'Home & Furniture', 'home-furniture', 50, 'Furniture and household goods.', '["Condition","Material"]'::jsonb),
  (null, 'item', 'Fashion', 'fashion', 60, 'Clothes, shoes and bags.', '["Size","Condition"]'::jsonb),
  (null, 'service', 'Services', 'services', 70, 'Trades, repairs, tutoring and local services.', '["Coverage area","Availability"]'::jsonb),
  (null, 'item', 'Other', 'other', 90, 'Posts that do not fit another category.', '[]'::jsonb)
on conflict (slug) do nothing;

insert into marketplace_categories (parent_id, kind, name, slug, sort_order, attributes)
select c.id, 'item', v.name, v.slug, v.sort_order, v.attributes::jsonb
from marketplace_categories c
cross join (values
  ('Houses & Apartments for Rent', 'houses-for-rent', 10, '["Bedrooms","Property type","Furnishing"]'),
  ('Houses & Apartments for Sale', 'houses-for-sale', 20, '["Bedrooms","Property type"]'),
  ('Land & Plots', 'land-and-plots', 30, '["Size","Title"]'),
  ('Short Let', 'short-let', 40, '["Bedrooms","Property type"]'),
  ('Commercial Property', 'commercial-property', 50, '["Property type"]')
) as v(name, slug, sort_order, attributes)
where c.slug = 'property'
on conflict (slug) do nothing;

insert into marketplace_categories (parent_id, kind, name, slug, sort_order, attributes)
select c.id, 'item', v.name, v.slug, v.sort_order, v.attributes::jsonb
from marketplace_categories c
cross join (values
  ('Mobile Phones', 'mobile-phones', 10, '["Brand","Storage","Condition"]'),
  ('Tablets', 'tablets', 20, '["Brand","Storage","Condition"]'),
  ('Phone Accessories', 'phone-accessories', 30, '["Compatible brand","Condition"]'),
  ('Smart Watches', 'smart-watches', 40, '["Brand","Condition"]')
) as v(name, slug, sort_order, attributes)
where c.slug = 'phones-tablets'
on conflict (slug) do nothing;

insert into marketplace_categories (parent_id, kind, name, slug, sort_order, attributes)
select c.id, 'item', v.name, v.slug, v.sort_order, '[]'::jsonb
from marketplace_categories c
cross join (values
  ('Bedsitter', 'bedsitter', 10),
  ('One Bedroom', 'one-bedroom', 20),
  ('Two Bedroom', 'two-bedroom', 30),
  ('Three Bedroom', 'three-bedroom', 40),
  ('Rental Apartment', 'rental-apartment', 50),
  ('Bungalow', 'rental-bungalow', 60)
) as v(name, slug, sort_order)
where c.slug = 'houses-for-rent'
on conflict (slug) do nothing;

insert into marketplace_categories (parent_id, kind, name, slug, sort_order, attributes)
select c.id, 'item', v.name, v.slug, v.sort_order, '[]'::jsonb
from marketplace_categories c
cross join (values
  ('Smartphones', 'smartphones', 10),
  ('Feature Phones', 'feature-phones', 20)
) as v(name, slug, sort_order)
where c.slug = 'mobile-phones'
on conflict (slug) do nothing;

insert into marketplace_categories (parent_id, kind, name, slug, sort_order, attributes)
select c.id, 'item', v.name, v.slug, v.sort_order, '[]'::jsonb
from marketplace_categories c
cross join (values
  ('TV & Audio', 'tv-and-audio', 10),
  ('Computers & Laptops', 'computers-and-laptops', 20),
  ('Cameras', 'cameras', 30),
  ('Generators', 'generators', 40)
) as v(name, slug, sort_order)
where c.slug = 'electronics'
on conflict (slug) do nothing;

insert into marketplace_categories (parent_id, kind, name, slug, sort_order, attributes)
select c.id, 'item', v.name, v.slug, v.sort_order, '[]'::jsonb
from marketplace_categories c
cross join (values
  ('Cars', 'cars', 10),
  ('Motorcycles', 'motorcycles', 20),
  ('Bicycles', 'bicycles', 30)
) as v(name, slug, sort_order)
where c.slug = 'vehicles'
on conflict (slug) do nothing;

insert into marketplace_categories (parent_id, kind, name, slug, sort_order, attributes)
select c.id, 'item', v.name, v.slug, v.sort_order, '[]'::jsonb
from marketplace_categories c
cross join (values
  ('Furniture', 'furniture', 10),
  ('Home Appliances', 'home-appliances', 20),
  ('Kitchenware', 'kitchenware', 30)
) as v(name, slug, sort_order)
where c.slug = 'home-furniture'
on conflict (slug) do nothing;

insert into marketplace_categories (parent_id, kind, name, slug, sort_order, attributes)
select c.id, 'item', v.name, v.slug, v.sort_order, '[]'::jsonb
from marketplace_categories c
cross join (values
  ('Clothes', 'clothes', 10),
  ('Shoes', 'shoes', 20),
  ('Bags', 'bags', 30)
) as v(name, slug, sort_order)
where c.slug = 'fashion'
on conflict (slug) do nothing;

insert into marketplace_categories (parent_id, kind, name, slug, sort_order, attributes)
select c.id, 'service', v.name, v.slug, v.sort_order, '[]'::jsonb
from marketplace_categories c
cross join (values
  ('Building & Trades', 'building-and-trades', 10),
  ('Repairs', 'repairs', 20),
  ('Cleaning', 'cleaning', 30),
  ('Tutoring', 'tutoring', 40),
  ('Beauty & Personal Care', 'beauty-and-personal-care', 50),
  ('Transport & Delivery', 'transport-and-delivery', 60),
  ('Events & Catering', 'events-and-catering', 70)
) as v(name, slug, sort_order)
where c.slug = 'services'
on conflict (slug) do nothing;

insert into marketplace_categories (parent_id, kind, name, slug, sort_order, attributes)
select c.id, 'service', v.name, v.slug, v.sort_order, '[]'::jsonb
from marketplace_categories c
cross join (values
  ('Plumbing', 'plumbing', 10),
  ('Electrical', 'electrical', 20),
  ('Carpentry', 'carpentry', 30)
) as v(name, slug, sort_order)
where c.slug = 'building-and-trades'
on conflict (slug) do nothing;

-- Keep old free-text posts browsable while new posts use category_id.
update listings l
set category_id = c.id
from marketplace_categories c
where l.category_id is null
  and lower(trim(l.category)) = lower(c.name);

update listings l
set category_id = (select id from marketplace_categories where slug = 'mobile-phones')
where l.category_id is null
  and lower(trim(l.category)) in ('phones', 'mobile phones', 'smartphone', 'smartphones');

update listings l
set category_id = (select id from marketplace_categories where slug = 'bicycles')
where l.category_id is null and lower(trim(l.category)) in ('bikes', 'bicycle');

update listings l
set category_id = (select id from marketplace_categories where slug = 'other')
where l.category_id is null;
