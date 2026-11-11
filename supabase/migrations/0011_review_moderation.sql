-- Review moderation + honest store ratings.
--
-- Reviews had no moderation fields, the same delivered order could be
-- reviewed repeatedly, and `stores.rating` / `review_count` were never
-- recomputed after a review was written — every store displayed its seeded
-- 4.5 forever.

begin;

alter table store_reviews
  add column if not exists is_hidden boolean not null default false,
  add column if not exists flag_reason text,
  add column if not exists moderated_by integer references users(id) on delete set null,
  add column if not exists moderated_at timestamptz;

alter table product_reviews
  add column if not exists is_hidden boolean not null default false,
  add column if not exists flag_reason text,
  add column if not exists moderated_by integer references users(id) on delete set null,
  add column if not exists moderated_at timestamptz;

-- One review per delivered order (unverified/manual reviews may still exist
-- with a null order_id, so the constraint is partial).
create unique index if not exists store_reviews_one_per_order
  on store_reviews (store_id, order_id) where order_id is not null;

create unique index if not exists product_reviews_one_per_order
  on product_reviews (product_id, order_id) where order_id is not null;

-- Backfill the storefront aggregates from reviews that exist today.
update stores s
set
  review_count = agg.n,
  rating = agg.avg_rating
from (
  select
    store_id,
    count(*)::integer as n,
    round(avg(rating))::integer as avg_rating
  from store_reviews
  where is_hidden = false
  group by store_id
) agg
where s.id = agg.store_id;

commit;
