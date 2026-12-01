-- Give every seeded marketplace category an icon key from the app's icon set.
-- Admin-added categories can pick their own icon in the admin panel; this only
-- fills the rows that were seeded without one.

with mapping(slug, icon) as (
  values
    ('property', 'building'),
    ('phones-tablets', 'smartphone'),
    ('electronics', 'tv'),
    ('vehicles', 'car'),
    ('home-furniture', 'sofa'),
    ('fashion', 'shirt'),
    ('services', 'wrench'),
    ('other', 'shapes'),
    ('houses-for-rent', 'house'),
    ('houses-for-sale', 'building'),
    ('land-and-plots', 'land'),
    ('short-let', 'calendar'),
    ('commercial-property', 'briefcase'),
    ('mobile-phones', 'smartphone'),
    ('tablets', 'tablet'),
    ('phone-accessories', 'headphones'),
    ('smart-watches', 'watch'),
    ('tv-and-audio', 'tv'),
    ('computers-and-laptops', 'laptop'),
    ('cameras', 'camera'),
    ('generators', 'power'),
    ('cars', 'car'),
    ('motorcycles', 'motorbike'),
    ('bicycles', 'bicycle'),
    ('furniture', 'sofa'),
    ('home-appliances', 'fridge'),
    ('kitchenware', 'kitchen'),
    ('clothes', 'shirt'),
    ('shoes', 'shoe'),
    ('bags', 'bag'),
    ('building-and-trades', 'helmet'),
    ('repairs', 'wrench'),
    ('cleaning', 'sparkles'),
    ('tutoring', 'cap'),
    ('beauty-and-personal-care', 'scissors'),
    ('transport-and-delivery', 'truck'),
    ('events-and-catering', 'party'),
    ('bedsitter', 'bed-single'),
    ('one-bedroom', 'bed-single'),
    ('two-bedroom', 'bed-double'),
    ('three-bedroom', 'bed-double'),
    ('rental-apartment', 'building'),
    ('rental-bungalow', 'house'),
    ('smartphones', 'smartphone'),
    ('feature-phones', 'smartphone'),
    ('plumbing', 'plumbing'),
    ('electrical', 'plug'),
    ('carpentry', 'ruler')
)
update marketplace_categories as category
set icon = mapping.icon,
    updated_at = now()
from mapping
where category.slug = mapping.slug
  and (category.icon is null or btrim(category.icon) = '');
