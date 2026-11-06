-- Marketplace listing detail: extra photos for the carousel.
CREATE TABLE IF NOT EXISTS public.listing_photos (
  id serial PRIMARY KEY NOT NULL,
  listing_id integer NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  image text NOT NULL,
  caption text,
  sort_order integer DEFAULT 0 NOT NULL,
  created_at timestamp with time zone NOT NULL
);
CREATE INDEX IF NOT EXISTS listing_photos_listing_idx ON public.listing_photos(listing_id);
