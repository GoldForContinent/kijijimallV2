-- Refresh the demo hot-deal board with approved, time-boxed offers from the
-- stores already in the system. Idempotent: existing products are not
-- duplicated, and expired deals get a fresh, staggered end date.

begin;

-- Existing seeded offers had all expired. Give them a fresh runway and a
-- believable amount of progress so the "ends soon / limited stock" UI reads
-- naturally.
update public.deals
   set is_approved = true,
       ends_at = now() + ((5 + (id % 5)) * interval '1 day'),
       stock_limit = case id
                       when 1 then 40
                       when 2 then 25
                       when 3 then 35
                       when 4 then 30
                       when 5 then 20
                       else stock_limit
                     end,
       sold = case id
                when 1 then 7
                when 2 then 11
                when 3 then 6
                when 4 then 9
                when 5 then 4
                else sold
              end
 where ends_at < now();

-- Fresh offers across shops, food, bakery, pharmacy and the community kitchen.
insert into public.deals (product_id, store_id, price, stock_limit, sold, ends_at, is_approved, is_featured)
select v.product_id,
       v.store_id,
       v.price,
       v.stock_limit,
       v.sold,
       now() + (v.days * interval '1 day'),
       true,
       v.featured
  from (values
    (5,  1, 110, 40, 6,  3, true),  -- Coca-Cola 1.5L at Baraka Shop
    (10, 1, 220, 25, 8,  4, false), -- Eggs Tray at Baraka Shop
    (14, 2, 550, 20, 12, 2, true),  -- Nyama Choma at Winsville Grill
    (18, 2, 430, 25, 7,  5, false), -- Beef Burger Combo at Winsville Grill
    (27, 3, 190, 20, 5,  3, true),  -- Chocolate Cake at Rafiki Bakers
    (36, 5, 110, 30, 4,  6, false), -- Hand Sanitizer at Baraka Pharmacy
    (41, 6, 150, 30, 9,  2, true),  -- Githeri & Beef at Mama Njeri Kitchen
    (44, 6, 45,  40, 10, 4, false)  -- Soda 50cl at Mama Njeri Kitchen
  ) as v(product_id, store_id, price, stock_limit, sold, days, featured)
 where not exists (
   select 1 from public.deals d where d.product_id = v.product_id
 );

commit;
