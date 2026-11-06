-- KijijiMall product detail page: photos + product-level reviews
-- Idempotent: safe to re-run.

CREATE TABLE IF NOT EXISTS public.product_photos (
  id serial PRIMARY KEY NOT NULL,
  product_id integer NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  image text NOT NULL,
  caption text,
  sort_order integer DEFAULT 0 NOT NULL,
  created_at timestamp with time zone NOT NULL
);

CREATE TABLE IF NOT EXISTS public.product_reviews (
  id serial PRIMARY KEY NOT NULL,
  product_id integer NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  store_id integer NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  rating integer NOT NULL,
  comment text,
  order_id integer REFERENCES public.orders(id) ON DELETE SET NULL,
  is_verified boolean DEFAULT false NOT NULL,
  created_at timestamp with time zone NOT NULL
);
