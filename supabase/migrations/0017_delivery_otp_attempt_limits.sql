-- H1.2: limit brute-force attempts on rider delivery OTP verification.
-- Failed attempts are counted per order; after the threshold the order is
-- locked for OTP delivery and must be resolved by an admin override/support.

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS delivery_otp_attempts integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS delivery_otp_locked_at timestamptz;

COMMENT ON COLUMN public.orders.delivery_otp_attempts IS 'Count of failed rider delivery-code verification attempts.';
COMMENT ON COLUMN public.orders.delivery_otp_locked_at IS 'Set when delivery-code verification is locked after too many failed attempts.';
