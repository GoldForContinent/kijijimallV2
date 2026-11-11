-- Per-order tracking secret.
-- Order ids are sequential, so the public tracking page/API must not expose
-- customer phone, address or delivery OTP to anyone who guesses an id.
-- Each order now carries a random token that is embedded in the link the
-- customer receives at checkout.
alter table orders add column if not exists public_token text;

-- Backfill existing orders so the column is never null for old rows.
update orders
set public_token = md5(random()::text || id::text || clock_timestamp()::text)
where public_token is null;

create index if not exists orders_public_token_idx on orders (public_token);
