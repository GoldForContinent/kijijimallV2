-- Phase 2 of the zoning cutover.
-- counties -> zones -> stores/listings/housing/riders/orders.
-- A zone belongs to exactly one county; all local content belongs to a zone.
-- County is derived through the zone rather than copied onto every child row,
-- so a store cannot disagree with its own listings about what county it is in.

begin;

-- The existing counties table contains duplicates and non-counties (for
-- example "Malindi", "Kilifi North", "Mashujaa") and no other table has a
-- foreign key to it yet, so rebuild it deterministically from the official
-- First Schedule list of the 47 Kenyan counties.
truncate table public.counties restart identity;

insert into public.counties (id, name, code) values
  (1,  'Mombasa',          'MSA'),
  (2,  'Kwale',            'KWA'),
  (3,  'Kilifi',           'KIL'),
  (4,  'Tana River',       'TNR'),
  (5,  'Lamu',             'LAM'),
  (6,  'Taita/Taveta',     'TTV'),
  (7,  'Garissa',          'GAR'),
  (8,  'Wajir',            'WAJ'),
  (9,  'Mandera',          'MAN'),
  (10, 'Marsabit',         'MRS'),
  (11, 'Isiolo',           'ISO'),
  (12, 'Meru',             'MER'),
  (13, 'Tharaka-Nithi',    'TNT'),
  (14, 'Embu',             'EMB'),
  (15, 'Kitui',            'KIT'),
  (16, 'Machakos',         'MCH'),
  (17, 'Makueni',          'MAK'),
  (18, 'Nyandarua',        'NYA'),
  (19, 'Nyeri',            'NYR'),
  (20, 'Kirinyaga',        'KIR'),
  (21, 'Murang''a',        'MUR'),
  (22, 'Kiambu',           'KIAM'),
  (23, 'Turkana',          'TUR'),
  (24, 'West Pokot',       'WPK'),
  (25, 'Samburu',          'SAM'),
  (26, 'Trans Nzoia',      'TNZ'),
  (27, 'Uasin Gishu',      'UAS'),
  (28, 'Elgeyo/Marakwet',  'ELM'),
  (29, 'Nandi',            'NAN'),
  (30, 'Baringo',          'BAR'),
  (31, 'Laikipia',         'LAI'),
  (32, 'Nakuru',           'NAK'),
  (33, 'Narok',            'NAR'),
  (34, 'Kajiado',          'KAJ'),
  (35, 'Kericho',          'KER'),
  (36, 'Bomet',            'BOM'),
  (37, 'Kakamega',         'KAK'),
  (38, 'Vihiga',           'VIH'),
  (39, 'Bungoma',          'BUG'),
  (40, 'Busia',            'BUS'),
  (41, 'Siaya',            'SIA'),
  (42, 'Kisumu',           'KIS'),
  (43, 'Homa Bay',         'HOB'),
  (44, 'Migori',           'MIG'),
  (45, 'Kisii',            'KISII'),
  (46, 'Nyamira',          'NYM'),
  (47, 'Nairobi City',     'NBI');

select setval(pg_get_serial_sequence('public.counties', 'id'), (select max(id) from public.counties));

alter table public.counties
  add constraint counties_name_key unique (name),
  add constraint counties_code_key unique (code);

-- Link zones to their county.
alter table public.zones add column if not exists county_id integer;

-- Operator-confirmed mapping for the two existing zones.
update public.zones
   set county_id = case lower(slug)
                     when 'rafiki' then 32  -- Nakuru
                     when 'kamulu' then 47  -- Nairobi City
                   end
 where lower(slug) in ('rafiki', 'kamulu')
   and county_id is null;

-- Fail loudly rather than silently leaving a zone county-less.
do $$
begin
  if exists (select 1 from public.zones where county_id is null) then
    raise exception 'Every zone must be assigned to a county before 0019 can complete';
  end if;
end $$;

alter table public.zones alter column county_id set not null;

alter table public.zones
  add constraint zones_county_id_fkey
  foreign key (county_id) references public.counties (id) on delete restrict;

create index if not exists zones_county_id_idx on public.zones (county_id);

-- A delivered order's zone must match the store that fulfilled it. Checkout
-- already sets this; the trigger stops a future bug from creating a rider job
-- in the wrong zone.
create or replace function public.assert_order_zone_matches_store()
returns trigger
language plpgsql
as $$
begin
  if exists (
    select 1 from public.stores s
     where s.id = new.store_id
       and s.zone_id <> new.zone_id
  ) then
    raise exception 'Order zone must match the store zone';
  end if;
  return new;
end $$;

drop trigger if exists orders_zone_matches_store on public.orders;
create trigger orders_zone_matches_store
  before insert or update of store_id, zone_id on public.orders
  for each row execute function public.assert_order_zone_matches_store();

commit;
