-- Account page: saved addresses + in-app notifications

CREATE TABLE IF NOT EXISTS public.addresses (
  id serial PRIMARY KEY NOT NULL,
  user_id integer NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  label text NOT NULL DEFAULT 'Home',
  street text NOT NULL,
  zone_id integer REFERENCES public.zones(id) ON DELETE SET NULL,
  lat text,
  lng text,
  notes text,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL
);

CREATE INDEX IF NOT EXISTS addresses_user_idx ON public.addresses(user_id);

CREATE TABLE IF NOT EXISTS public.notifications (
  id serial PRIMARY KEY NOT NULL,
  user_id integer NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text,
  link text,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL
);

CREATE INDEX IF NOT EXISTS notifications_user_idx ON public.notifications(user_id);
CREATE INDEX IF NOT EXISTS notifications_user_unread_idx ON public.notifications(user_id) WHERE is_read = false;
