-- Supabase Storage RLS policies for KijijiMall public buckets.
-- Public read for catalog images; anonymous insert/update/delete so vendors
-- can upload without auth for now. Prescriptions bucket stays private (no policies).
-- Run once via: supabase db query --linked -f scripts/storage-policies.sql

-- public read for catalog images
DROP POLICY IF EXISTS "public read product-images" ON storage.objects;
CREATE POLICY "public read product-images"
  ON storage.objects FOR SELECT
  USING (bucket_id IN ('product-images','store-covers','house-photos'));

-- anonymous insert/update/delete for vendor uploads (tighten later with real auth)
DROP POLICY IF EXISTS "anon insert product-images" ON storage.objects;
DROP POLICY IF EXISTS "anon update product-images" ON storage.objects;
DROP POLICY IF EXISTS "anon delete product-images" ON storage.objects;
CREATE POLICY "anon insert product-images"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id IN ('product-images','store-covers','house-photos'));

CREATE POLICY "anon update product-images"
  ON storage.objects FOR UPDATE
  USING (bucket_id IN ('product-images','store-covers','house-photos'));

CREATE POLICY "anon delete product-images"
  ON storage.objects FOR DELETE
  USING (bucket_id IN ('product-images','store-covers','house-photos'));
