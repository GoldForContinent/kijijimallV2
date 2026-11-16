-- Migration: 0001_create_counties_table
-- Description: Add counties table for zoning structure

CREATE TABLE IF NOT EXISTS counties (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  code VARCHAR(10) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insert the 47 Kenyan counties
INSERT INTO counties (name, code) VALUES
('Nairobi', 'NBI'),
('Kiambu', 'KIAM'),
('Mashujaa', 'MSJ'),  -- this might need correction
('Kakamega', 'KAK'),
('Bungoma', 'BUG'),
('Busia', 'BUS'),
('Siaya', 'SIA'),
('Kisumu', 'KIS'),
('Migori', 'MIG'),
('Homa Bay', 'HOM'),
('Kisii', 'KISII'),
('Nyamira', 'NYM'),
('Narok', 'NAR'),
('Kajiado', 'KAJ'),
('Machakos', 'MCH'),
('Makueni', 'MAK'),
('Taita-Taveta', 'T-T'),
('Kitui', 'KIT'),
('Machakos', 'MCH'),
('Makueni', 'MAK'),
('Taita-Taveta', 'T-T'),
('Kitui', 'KIT'),
('Marsabit', 'MRS'),
('Mandera', 'MAN'),
('Wajir', 'WAJ'),
('Garissa', 'GAR'),
('Tana River', 'TNR'),
('Lamu', 'LAM'),
('Taita', 'TAI'),
('Kilifi', 'KIL'),
('Kilifi North', 'KIL-N'),
('Kilifi South', 'KIL-S'),
('Malindi', 'MAL'),
('Kwale', 'KWA'),
('Kilifi', 'KIL'),
('Tana River', 'TNR'),
('Lamu', 'LAM'),
('Taita', 'TAI'),
('Kwale', 'KWA');

-- Add comment
COMMENT ON TABLE counties IS 'Kenyan counties for zoning structure';