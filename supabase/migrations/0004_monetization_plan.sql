-- Per-store negotiable monetization plan (toggled by admin, not hard-coded by flow).
-- Plans: markup | commission | subscription | lead_fee | free.
-- Existing rows default to a smart hybrid markup: 5% with KSh 5 floor / KSh 50 cap,
-- so cheap staples stay affordable while big-ticket items don't explode.

ALTER TABLE public.stores
  ADD COLUMN IF NOT EXISTS monetization_plan text NOT NULL DEFAULT 'markup'
    CHECK (monetization_plan IN ('markup','commission','subscription','lead_fee','free')),
  ADD COLUMN IF NOT EXISTS markup_floor_kes integer NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS markup_cap_kes integer NOT NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS commission_percent integer NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS subscription_kes integer NOT NULL DEFAULT 1500,
  ADD COLUMN IF NOT EXISTS subscription_item_limit integer NOT NULL DEFAULT 200,
  ADD COLUMN IF NOT EXISTS booking_fee_kes integer NOT NULL DEFAULT 80,
  ADD COLUMN IF NOT EXISTS plan_active_from timestamp with time zone,
  ADD COLUMN IF NOT EXISTS plan_active_until timestamp with time zone,
  ADD COLUMN IF NOT EXISTS plan_notes text;

-- migrate legacy 10% markups down to the affordable 5% default
UPDATE public.stores SET markup_percent = 5 WHERE markup_percent = 10;

-- defaults by business flow (admin can override any store anytime)
UPDATE public.stores s
SET monetization_plan = 'markup', markup_percent = 5
FROM public.business_types b
WHERE s.business_type_id = b.id AND b.flow_type IN ('shop','menu','reorder');

UPDATE public.stores s
SET monetization_plan = 'commission', commission_percent = 3
FROM public.business_types b
WHERE s.business_type_id = b.id AND b.flow_type = 'listing';

UPDATE public.stores s
SET monetization_plan = 'subscription', subscription_kes = 1500, commission_percent = 1
FROM public.business_types b
WHERE s.business_type_id = b.id AND b.group = 'shop';

UPDATE public.stores s
SET monetization_plan = 'free'
FROM public.business_types b
WHERE s.business_type_id = b.id AND b.flow_type = 'pharmacy';

CREATE INDEX IF NOT EXISTS stores_monetization_plan_idx
  ON public.stores (monetization_plan);
