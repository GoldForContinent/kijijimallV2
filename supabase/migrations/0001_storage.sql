-- PataKaribu Supabase Storage — buckets + read/write policies
-- Generated from scripts/storage-policies.sql (idempotent: DROP IF EXISTS first)

INSERT INTO storage.buckets (id, name, public)
VALUES
  ('product-images','product-images', true),
  ('store-covers','store-covers', true),
  ('house-photos','house-photos', true),
  ('prescriptions','prescriptions', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "public read product-images" ON storage.objects;
DROP POLICY IF EXISTS "anon insert product-images" ON storage.objects;
DROP POLICY IF EXISTS "anon update product-images" ON storage.objects;
DROP POLICY IF EXISTS "anon delete product-images" ON storage.objects;

CREATE POLICY "public read product-images"
  ON storage.objects FOR SELECT
  USING (bucket_id IN ('product-images','store-covers','house-photos'));

CREATE POLICY "anon insert product-images"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id IN ('product-images','store-covers','house-photos'));

CREATE POLICY "anon update product-images"
  ON storage.objects FOR UPDATE
  USING (bucket_id IN ('product-images','store-covers','house-photos'));

CREATE POLICY "anon delete product-images"
  ON storage.objects FOR DELETE
  USING (bucket_id IN ('product-images','store-covers','house-photos'));
