import { db } from "./index";
import { eq, sql } from "drizzle-orm";
import {
  zones,
  businessTypes,
  stores,
  storeCategories,
  products,
  deals,
  riders,
  users,
  orders,
  listings,
  servicePhotos,
  housing,
  housingPhotos,
  viewingRequests,
  banners,
  settings,
  homepageSections,
  consultations,
  storePhotos,
  storeReviews,
  storeAnnouncements,
  type OrderItem,
  type StatusEntry,
  type ProductOption,
} from "./schema";

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

/* Images live in public/img so the demo works fully offline.
   Real photos are pre-downloaded there; if one is missing, a
   deterministic gradient SVG placeholder is generated instead. */
const imgDir = path.join(process.cwd(), "public", "img");
mkdirSync(imgDir, { recursive: true });

const hueOf = (s: string) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
  return h;
};

const img = (id: number, w: number, h: number, ext = "jpeg") => {
  const real = `p${id}-${w}x${h}.${ext}`;
  if (existsSync(path.join(imgDir, real))) return `/img/${real}`;

  const name = `p${id}-${w}x${h}.svg`;
  const hue = hueOf(`${id}:${w}:${h}`);
  const hue2 = (hue + 38) % 360;
  const r = Math.min(w, h);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="hsl(${hue} 42% 30%)"/>
<stop offset="1" stop-color="hsl(${hue2} 48% 13%)"/>
</linearGradient></defs>
<rect width="${w}" height="${h}" fill="url(#g)"/>
<circle cx="${Math.round(w * 0.82)}" cy="${Math.round(h * 0.18)}" r="${Math.round(r * 0.38)}" fill="hsl(${hue} 65% 62%)" opacity="0.14"/>
<circle cx="${Math.round(w * 0.14)}" cy="${Math.round(h * 0.86)}" r="${Math.round(r * 0.3)}" fill="hsl(${hue2} 70% 65%)" opacity="0.12"/>
<circle cx="${Math.round(w * 0.55)}" cy="${Math.round(h * 0.72)}" r="${Math.round(r * 0.16)}" fill="hsl(${(hue + 180) % 360} 60% 70%)" opacity="0.10"/>
</svg>`;
  writeFileSync(path.join(imgDir, name), svg);
  return `/img/${name}`;
};

const H = 3600_000;
const now = Date.now();
const later = (h: number) => new Date(now + h * H);
const ago = (h: number) => new Date(now - h * H);

async function main() {
  // wipe everything (children first) so re-seeding is idempotent
  await db.delete(viewingRequests);
  await db.delete(housingPhotos);
  await db.delete(housing);
  await db.delete(servicePhotos);
  await db.delete(listings);
  await db.delete(consultations);
  await db.delete(orders);
  /* riders now own a login account, so they must go before users */
  await db.delete(riders);
  await db.delete(deals);
  await db.delete(products);
  await db.delete(storeCategories);
  /* stores reference their vendor account — release that link before the
     users go, otherwise a real signup would block the wipe */
  await db.update(stores).set({ ownerId: null });
  await db.delete(users);
  await db.delete(stores);
  await db.delete(banners);
  await db.delete(homepageSections);
  await db.delete(settings);
  await db.delete(businessTypes);
  await db.delete(zones);
  // reset serial counters back to 1
  await db.execute(sql`truncate table viewing_requests, housing_photos, housing, service_photos, listings, consultations, orders, riders, deals, products, store_categories, users, stores, banners, homepage_sections, settings, business_types, zones, store_photos, store_reviews, store_announcements, wishlists, vendor_settlements restart identity cascade`);

  const [rafiki] = await db
    .insert(zones)
    .values({
      name: "Rafiki",
      slug: "rafiki",
      description: "Launch zone — 14 blocks around Rafiki roundabout.",
    })
    .returning();

  const { CATALOGUE } = await import("@/lib/catalogue");

  const allTypes = await db
    .insert(businessTypes)
    .values(
      CATALOGUE.map((c, i) => ({
        name: c.name,
        slug: c.slug,
        icon: c.icon,
        flowType: c.flowType,
        group: c.group,
        blurb: c.blurb,
        sortOrder: i + 1,
        starterCategories: c.starterCategories,
      }))
    )
    .returning();

  const typeBySlug = new Map(allTypes.map((t) => [t.slug, t]));
  const type = (slug: string) => {
    const t = typeBySlug.get(slug);
    if (!t) throw new Error(`seed: unknown business type "${slug}"`);
    return t;
  };

  const minimart = type("minimart");
  const restaurant = type("restaurant");
  const bakery = type("bakery");
  const water = type("water");
  const pharmacy = type("pharmacy");
  const secondHand = type("second-hand");
  const marketplace = type("marketplace");
  const housingType = type("housing");

  /* ---------- stores ---------- */

  const [barakaShop] = await db
    .insert(stores)
    .values({
      zoneId: rafiki.id, businessTypeId: minimart.id, name: "Baraka Shop", slug: "baraka-shop",
      tagline: "Your corner shop, delivered",
      description: "The busiest minimart in Rafiki. Groceries, drinks and household essentials at kiosk prices — delivered to your gate in under 30 minutes.",
      cover: img(36749151, 1200, 700), phone: "254711200301", isVerified: true, badge: "verified",
      isOpen: true, deliveryFee: 80, minOrder: 200, prepMinutes: 15, rating: 47, reviewCount: 128,
    })
    .returning();

  const [winsville] = await db
    .insert(stores)
    .values({
      zoneId: rafiki.id, businessTypeId: restaurant.id, name: "Winsville Grill", slug: "winsville-grill",
      tagline: "Hot grill, cold drinks",
      description: "Charcoal-grilled favourites from Rafiki's best open flame. Order once, taste why the queue is always there.",
      cover: img(7462841, 1200, 700), phone: "254711200302", isVerified: true, badge: "verified",
      isOpen: true, deliveryFee: 100, minOrder: 300, prepMinutes: 25, rating: 46, reviewCount: 89,
    })
    .returning();

  const [bakers] = await db
    .insert(stores)
    .values({
      zoneId: rafiki.id, businessTypeId: bakery.id, name: "Rafiki Bakers", slug: "rafiki-bakers",
      tagline: "Baked fresh at 5am",
      description: "Bread, croissants and cakes baked before sunrise. The school-run favourite since 2019.",
      cover: img(7405059, 1200, 700), phone: "254711200303", isVerified: true, badge: "verified",
      isOpen: true, deliveryFee: 60, minOrder: 100, prepMinutes: 10, rating: 48, reviewCount: 64,
    })
    .returning();

  const [rafikiWater] = await db
    .insert(stores)
    .values({
      zoneId: rafiki.id, businessTypeId: water.id, name: "Rafiki Water", slug: "rafiki-water",
      tagline: "Clean water, on your schedule",
      description: "Boiled, chlorinated and food-grade 20L jerrycans. One tap and your usual is on the way.",
      cover: img(30441492, 1200, 700), phone: "254711200304", isVerified: true, badge: "licensed",
      isOpen: true, deliveryFee: 50, minOrder: 0, prepMinutes: 10, rating: 45, reviewCount: 210,
    })
    .returning();

  const [pharmacyStore] = await db
    .insert(stores)
    .values({
      zoneId: rafiki.id, businessTypeId: pharmacy.id, name: "Baraka Pharmacy", slug: "baraka-pharmacy",
      tagline: "Licensed chemist · consult first",
      description: "A licensed chemist running the three-lane model: a small over-the-counter shelf, prescription upload for review, and a pharmacist you can talk to before you buy anything.",
      cover: img(14797855, 1200, 700), phone: "254711200305", isVerified: false,
      isOpen: true, deliveryFee: 80, minOrder: 0, prepMinutes: 15, rating: 44, reviewCount: 31,
    })
    .returning();

  const [mamaNjeri] = await db
    .insert(stores)
    .values({
      zoneId: rafiki.id, businessTypeId: restaurant.id, name: "Mama Njeri Kitchen", slug: "mama-njeri-kitchen",
      tagline: "Swahili flavours, home quantities",
      description: "Pilau, githeri and nyama mahamri cooked the way home does. Pending KijijiMall verification.",
      cover: img(8166269, 1200, 700), phone: "254711200306", isVerified: false,
      isOpen: true, deliveryFee: 80, minOrder: 200, prepMinutes: 20, rating: 46, reviewCount: 45,
    })
    .returning();

  /* ---------- service provider store (listing flow) ---------- */

  const [josephStore] = await db
    .insert(stores)
    .values({
      zoneId: rafiki.id, businessTypeId: type("fundi").id, name: "J. Mjamaa Plumbing & Repairs", slug: "j-mjamaa-plumbing",
      tagline: "Leaks, blocked drains, tank installation — same-day callouts",
      description: "Fundi wa maji serving Rafiki blocks. Leaks, blocked drains, tank installation and general repairs.",
      cover: img(15645054, 1200, 700), phone: "254744111222", isVerified: true, badge: "verified",
      isOpen: true, deliveryFee: 100, minOrder: 500, prepMinutes: 30, rating: 47, reviewCount: 23,
    })
    .returning();

  /* ---------- categories & products ---------- */

  const cat = async (storeId: number, name: string, order: number) => {
    const [c] = await db.insert(storeCategories).values({ storeId, name, sortOrder: order }).returning();
    return c;
  };

  const cBaraka = {
    groceries: await cat(barakaShop.id, "Groceries", 1),
    drinks: await cat(barakaShop.id, "Drinks", 2),
    household: await cat(barakaShop.id, "Household", 3),
    personal: await cat(barakaShop.id, "Personal Care", 4),
  };
  const cWins = {
    starters: await cat(winsville.id, "Starters", 1),
    mains: await cat(winsville.id, "Mains", 2),
    drinks: await cat(winsville.id, "Drinks", 3),
  };
  const cBakery = {
    bread: await cat(bakers.id, "Bread", 1),
    pastries: await cat(bakers.id, "Pastries", 2),
    cakes: await cat(bakers.id, "Cakes", 3),
  };
  const cWater = await cat(rafikiWater.id, "Water", 1);
  const cPharm = {
    otc: await cat(pharmacyStore.id, "OTC essentials", 1),
    firstAid: await cat(pharmacyStore.id, "First Aid", 2),
    care: await cat(pharmacyStore.id, "Personal Care", 3),
    vitamins: await cat(pharmacyStore.id, "Vitamins", 4),
    /* not browsable on the storefront — dispensed only after review */
    rx: await cat(pharmacyStore.id, "Prescription Only", 5),
  };
  const cNjeri = {
    mains: await cat(mamaNjeri.id, "Mains", 1),
    drinks: await cat(mamaNjeri.id, "Drinks", 2),
  };

  const P = async (v: {
    storeId: number; categoryId?: number; name: string; description?: string;
    price: number; image: string; stock?: number; options?: ProductOption[];
  }) => (await db.insert(products).values(v).returning())[0];

  const [supermalt, rice, oil, tomatoes] = await Promise.all([
    P({ storeId: barakaShop.id, categoryId: cBaraka.drinks.id, name: "Supermalt 50cl", description: "The mtaani classic. Ice-cold.", price: 80, image: img(16211537, 640, 640) }),
    P({ storeId: barakaShop.id, categoryId: cBaraka.groceries.id, name: "Basmati Rice 1kg", description: "Long grain, good for biryani days.", price: 160, image: img(17546505, 640, 640) }),
    P({ storeId: barakaShop.id, categoryId: cBaraka.groceries.id, name: "Cooking Oil 1L", description: "Crisp & pure, cooking blend.", price: 320, image: img(36798186, 640, 640) }),
    P({ storeId: barakaShop.id, categoryId: cBaraka.groceries.id, name: "Tomatoes 1kg", description: "Fresh from the morning market.", price: 120, image: img(34700570, 640, 640, "png") }),
  ]);
  await Promise.all([
    P({ storeId: barakaShop.id, categoryId: cBaraka.drinks.id, name: "Coca-Cola 1.5L", price: 150, image: img(10907746, 640, 640), description: "Party size." }),
    P({ storeId: barakaShop.id, categoryId: cBaraka.groceries.id, name: "Sugar 1kg", price: 145, image: img(36749151, 640, 640) }),
    P({ storeId: barakaShop.id, categoryId: cBaraka.groceries.id, name: "Wheat Flour 2kg", price: 220, image: img(17546505, 640, 640) }),
    P({ storeId: barakaShop.id, categoryId: cBaraka.personal.id, name: "Soap Bar", price: 40, image: img(10907746, 640, 640) }),
    P({ storeId: barakaShop.id, categoryId: cBaraka.personal.id, name: "Dettol Handwash 250ml", price: 190, image: img(36798186, 640, 640) }),
    P({ storeId: barakaShop.id, categoryId: cBaraka.groceries.id, name: "Eggs Tray (30)", price: 280, image: img(19138180, 640, 640) }),
    P({ storeId: barakaShop.id, categoryId: cBaraka.groceries.id, name: "Slice Bread", price: 60, image: img(7966005, 640, 640) }),
    P({ storeId: barakaShop.id, categoryId: cBaraka.groceries.id, name: "Mandazi Pack (6)", price: 50, image: img(5112575, 640, 640), description: "Morning tea sidekick." }),
  ]);

  const menuOptsChips = [
    { id: "size", label: "Size", required: true, choices: [
      { label: "Small", price: 0 }, { label: "Medium", price: 80 }, { label: "Large", price: 150 } ] },
  ];
  const menuOptsChicken = [
    { id: "size", label: "Chicken", required: true, choices: [
      { label: "Half chicken", price: -150 }, { label: "Whole chicken", price: 0 } ] },
    { id: "spice", label: "Spice level", required: true, choices: [
      { label: "Mild", price: 0 }, { label: "Medium", price: 0 }, { label: "Hot", price: 0 } ] },
    { id: "extras", label: "Extras", required: false, choices: [
      { label: "Extra ugali", price: 50 }, { label: "Kachumbari", price: 30 }, { label: "Beef burger", price: 120 } ] },
  ];
  const menuOptsSamosa = [
    { id: "chutney", label: "Chutney", required: true, choices: [
      { label: "Tomato", price: 0 }, { label: "Beetroot", price: 0 } ] },
  ];

  const [chicken, choma] = await Promise.all([
    P({ storeId: winsville.id, categoryId: cWins.mains.id, name: "Grilled Chicken", description: "Charcoal-smoked, served with ugali & kachumbari.", price: 450, image: img(28902895, 640, 640), options: menuOptsChicken }),
    P({ storeId: winsville.id, categoryId: cWins.mains.id, name: "Nyama Choma (500g)", description: "Open-flame goat or beef. Pepper on the side.", price: 700, image: img(262945, 640, 640), options: [
      { id: "pepper", label: "Kachumbari", required: true, choices: [
        { label: "With", price: 0 }, { label: "Without", price: 0 } ] },
    ] }),
  ]);
  await Promise.all([
    P({ storeId: winsville.id, categoryId: cWins.starters.id, name: "Samosa (2 pcs)", description: "Crispy, beef or potato.", price: 100, image: img(5031949, 640, 640), options: menuOptsSamosa }),
    P({ storeId: winsville.id, categoryId: cWins.starters.id, name: "Chips", description: "Crispy french fries, salted hot.", price: 120, image: img(17548797, 640, 640), options: menuOptsChips }),
    P({ storeId: winsville.id, categoryId: cWins.starters.id, name: "Mandazi & Chai", description: "Two mandazi with a full glass of chai.", price: 80, image: img(5112575, 640, 640) }),
    P({ storeId: winsville.id, categoryId: cWins.mains.id, name: "Beef Burger Combo", description: "Grilled beef patty, chips, house sauce.", price: 550, image: img(13443236, 640, 640) }),
    P({ storeId: winsville.id, categoryId: cWins.drinks.id, name: "Pepsi 50cl", price: 80, image: img(16211537, 640, 640) }),
    P({ storeId: winsville.id, categoryId: cWins.drinks.id, name: "Water 50cl", price: 40, image: img(15524063, 640, 640) }),
    P({ storeId: winsville.id, categoryId: cWins.drinks.id, name: "Maziwa 250ml", price: 40, image: img(19138180, 640, 640) }),
  ]);

  await Promise.all([
    P({ storeId: bakers.id, categoryId: cBakery.bread.id, name: "Round Bread", price: 80, image: img(7405059, 640, 640) }),
    P({ storeId: bakers.id, categoryId: cBakery.pastries.id, name: "Butter Croissant", price: 90, image: img(13736076, 640, 640), description: "Flaky, 5am batch." }),
    P({ storeId: bakers.id, categoryId: cBakery.pastries.id, name: "Sliced Croissant 12pc", price: 110, image: img(13428169, 640, 640) }),
    P({ storeId: bakers.id, categoryId: cBakery.bread.id, name: "Baguette", price: 70, image: img(7966005, 640, 640) }),
    P({ storeId: bakers.id, categoryId: cBakery.pastries.id, name: "Mandazi (2)", price: 40, image: img(5112575, 640, 640) }),
    P({ storeId: bakers.id, categoryId: cBakery.cakes.id, name: "Chocolate Cake ¼", price: 250, image: img(35565554, 640, 640) }),
    P({ storeId: bakers.id, categoryId: cBakery.cakes.id, name: "Fruit Cake ¼", price: 280, image: img(5112575, 640, 640) }),
  ]);

  const [jerrycan] = await Promise.all([
    P({ storeId: rafikiWater.id, categoryId: cWater.id, name: "20L Jerrycan", description: "Boiled & food-grade. The family standard.", price: 120, image: img(30441492, 640, 640), stock: 200 }),
    P({ storeId: rafikiWater.id, categoryId: cWater.id, name: "10L Canister", price: 80, image: img(15524063, 640, 640) }),
    P({ storeId: rafikiWater.id, categoryId: cWater.id, name: "5L Canister", price: 50, image: img(15524063, 640, 640) }),
    P({ storeId: rafikiWater.id, categoryId: cWater.id, name: "Sachet Pack (100)", price: 100, image: img(15524063, 640, 640), description: "Great for classrooms & events." }),
  ]);

  const pharmProducts = await Promise.all([
    P({ storeId: pharmacyStore.id, categoryId: cPharm.otc.id, name: "Paracetamol 500mg (20s)", description: "Over-the-counter pain and fever relief.", price: 60, image: img(8657368, 640, 640) }),
    P({ storeId: pharmacyStore.id, categoryId: cPharm.otc.id, name: "ORS Sachet", description: "Oral rehydration salts.", price: 20, image: img(8657368, 640, 640) }),
    P({ storeId: pharmacyStore.id, categoryId: cPharm.firstAid.id, name: "Adhesive Bandages", price: 40, image: img(14797855, 640, 640) }),
    P({ storeId: pharmacyStore.id, categoryId: cPharm.care.id, name: "Hand Sanitizer 250ml", price: 150, image: img(8657368, 640, 640) }),
    P({ storeId: pharmacyStore.id, categoryId: cPharm.vitamins.id, name: "Vitamin C 1000mg (30s)", price: 350, image: img(8657368, 640, 640) }),
    /* prescription-only lines: never browsable, only dispensed after the
       pharmacist has reviewed a request */
    P({ storeId: pharmacyStore.id, categoryId: cPharm.rx.id, name: "Amlodipine 5mg (30s)", description: "Blood pressure. Prescription only.", price: 480, image: img(14797855, 640, 640) }),
    P({ storeId: pharmacyStore.id, categoryId: cPharm.rx.id, name: "Metformin 500mg (60s)", description: "Diabetes. Prescription only.", price: 620, image: img(14797855, 640, 640) }),
    P({ storeId: pharmacyStore.id, categoryId: cPharm.rx.id, name: "Amoxicillin 500mg (21s)", description: "Antibiotic. Prescription only.", price: 350, image: img(14797855, 640, 640) }),
  ]);

  /* ---------- pharmacy consultations ----------
     A chemist reviews every request before dispensing. Seed a couple so the
     pharmacy dashboard has a real queue to work through. */
  await db.insert(consultations).values([
    {
      storeId: pharmacyStore.id,
      ref: "RX-7K2M4P",
      kind: "consult" as const,
      customerName: "Wanjiku Kamau",
      customerPhone: "254711555001",
      symptoms:
        "Fever and headache for two days, worse in the evening. No known allergies. I have been taking water but the fever keeps coming back.",
      status: "pending" as const,
      items: [],
      createdAt: ago(3),
    },
    {
      storeId: pharmacyStore.id,
      ref: "RX-9T5B1N",
      kind: "prescription" as const,
      customerName: "Brian Otieno",
      customerPhone: "254711555002",
      symptoms: "Prescription from Kibera clinic for hypertension.",
      status: "pending" as const,
      items: [],
      createdAt: ago(20),
    },
    {
      storeId: pharmacyStore.id,
      ref: "RX-3D8R6C",
      kind: "consult" as const,
      customerName: "Mercy Njeri",
      customerPhone: "254711555003",
      symptoms: "Stomach upset after eating street food. Mild cramps since morning.",
      status: "approved" as const,
      pharmacistNote:
        "Take one ORS sachet in water after each loose stool, and paracetamol if the cramps get worse. Come back if it does not settle in two days.",
      items: [
        {
          productId: pharmProducts[1].id,
          name: pharmProducts[1].name,
          price: pharmProducts[1].price,
          qty: 6,
          storeId: pharmacyStore.id,
          storeSlug: pharmacyStore.slug,
          storeName: pharmacyStore.name,
        },
        {
          productId: pharmProducts[0].id,
          name: pharmProducts[0].name,
          price: pharmProducts[0].price,
          qty: 1,
          storeId: pharmacyStore.id,
          storeSlug: pharmacyStore.slug,
          storeName: pharmacyStore.name,
        },
      ],
      createdAt: ago(30),
    },
  ]);

  await Promise.all([
    P({ storeId: mamaNjeri.id, categoryId: cNjeri.mains.id, name: "Githeri & Beef", description: "Cooked all morning. Beef on top.", price: 200, image: img(8166269, 640, 640) }),
    P({ storeId: mamaNjeri.id, categoryId: cNjeri.mains.id, name: "Ugali & Sukuma", description: "Soft ugali, sukuma wiki, kachumbari.", price: 150, image: img(7462841, 640, 640) }),
    P({ storeId: mamaNjeri.id, categoryId: cNjeri.mains.id, name: "Pilau (half)", description: "Spiced rice, mutton optional.", price: 250, image: img(8166269, 640, 640), options: [
      { id: "mutton", label: "Add mutton", required: false, choices: [
        { label: "No", price: 0 }, { label: "Yes (+150)", price: 150 } ] },
    ] }),
    P({ storeId: mamaNjeri.id, categoryId: cNjeri.drinks.id, name: "Soda 50cl", price: 60, image: img(16211537, 640, 640) }),
  ]);

  /* ---------- hot deals ---------- */

  await db.insert(deals).values([
    { productId: supermalt.id, storeId: barakaShop.id, price: 60, stockLimit: 20, sold: 4, endsAt: later(13), isApproved: true, isFeatured: true },
    { productId: oil.id, storeId: barakaShop.id, price: 280, stockLimit: 12, sold: 3, endsAt: later(26), isApproved: true, isFeatured: false },
    { productId: tomatoes.id, storeId: barakaShop.id, price: 90, stockLimit: 15, sold: 9, endsAt: later(5), isApproved: true, isFeatured: true },
    { productId: (await db.select().from(products).where(sql`name = 'Butter Croissant'`))[0].id, storeId: bakers.id, price: 70, stockLimit: 10, sold: 2, endsAt: later(18), isApproved: true, isFeatured: false },
    { productId: jerrycan.id, storeId: rafikiWater.id, price: 110, stockLimit: 40, sold: 12, endsAt: later(30), isApproved: true, isFeatured: true },
  ]);

  /* ---------- riders & users ---------- */

  const [otis, , sam] = await db
    .insert(riders)
    .values([
      { name: "Otis Mwangi", phone: "254720111222", zoneId: rafiki.id, jobsCount: 45, isActive: true },
      { name: "Kevin Otieno", phone: "254720333444", zoneId: rafiki.id, jobsCount: 32 },
      { name: "Sam Kamau", phone: "254720555666", zoneId: rafiki.id, jobsCount: 58 },
    ])
    .returning();

  const [, peterBaraka, wanjiru, sarahChemist, jamesGrill, graceWater, otisAccount, kariukiAccount, josephAccount] = await db
    .insert(users)
    .values([
      { name: "Achieng Omondi", username: "achieng", phone: "0722000111", email: "achieng@demo.kijiji", sex: "female", dateOfBirth: "1996-04-12", role: "customer" },
      { name: "Peter Baraka", username: "peter", phone: "0733000222", email: "peter@barakashop.ke", sex: "male", dateOfBirth: "1988-11-03", role: "vendor", storeId: barakaShop.id },
      { name: "Wanjiru K.", username: "wanjiru", phone: "0744000333", email: "admin@kijijimall.app", sex: "female", dateOfBirth: "1990-02-20", role: "admin" },
      /* one vendor account per flow so every dashboard can be demoed */
      { name: "Sarah Wanjiru", username: "sarah", phone: "0733000444", email: "sarah@barakapharmacy.ke", sex: "female", dateOfBirth: "1993-07-15", role: "vendor", storeId: pharmacyStore.id },
      { name: "James Otieno", username: "james", phone: "0733000555", email: "james@winsville.co.ke", sex: "male", dateOfBirth: "1985-09-08", role: "vendor", storeId: winsville.id },
      { name: "Grace Naliaka", username: "grace", phone: "0733000666", email: "grace@rafikiwater.co.ke", sex: "female", dateOfBirth: "1991-12-01", role: "vendor", storeId: rafikiWater.id },
      /* the demo rider account that opens the boda dashboard */
      { name: "Otis Mwangi", username: "otis", phone: "0720111222", email: "otis@demo.kijiji", sex: "male", dateOfBirth: "1997-05-19", role: "rider" },
      /* the demo landlord account that opens "My properties" */
      { name: "Kariuki Mwangi", username: "kariuki", phone: "0741000111", email: "kariuki@demo.kijiji", sex: "male", dateOfBirth: "1982-03-27", role: "landlord" },
      /* the demo service provider account that opens the vendor dashboard (listing flow) */
      { name: "Joseph Mjamaa", username: "joseph", phone: "0744111222", email: "joseph@demo.kijiji", sex: "male", dateOfBirth: "1987-08-14", role: "vendor", storeId: josephStore.id },
    ])
    .returning();

  /* Demo accounts keep the one-tap login path (no hash), so they stay
     zero-friction in the demo while real signups use phone + password. */
  void peterBaraka;
  void wanjiru;
  void sarahChemist;
  void jamesGrill;
  void graceWater;
  void kariukiAccount;
  void josephAccount;

  /* link the rider profile to the account that opens /rider */
  await db.update(riders).set({ userId: otisAccount.id }).where(eq(riders.id, otis.id));
  void sam;

  /* link each vendor account to the store it runs, both ways */
  await db.update(stores).set({ ownerId: peterBaraka.id }).where(eq(stores.id, barakaShop.id));
  await db.update(stores).set({ ownerId: sarahChemist.id }).where(eq(stores.id, pharmacyStore.id));
  await db.update(stores).set({ ownerId: jamesGrill.id }).where(eq(stores.id, winsville.id));
  await db.update(stores).set({ ownerId: graceWater.id }).where(eq(stores.id, rafikiWater.id));
  await db.update(stores).set({ ownerId: josephAccount.id }).where(eq(stores.id, josephStore.id));

  /* ---------- seed orders for Achieng ---------- */

  const nyamaItems: OrderItem[] = [
    { productId: choma.id, name: "Nyama Choma (500g)", image: img(262945, 640, 640), price: 700, qty: 1, options: "Kachumbari: With", storeId: winsville.id, storeSlug: "winsville-grill", storeName: "Winsville Grill" },
    { productId: 0, name: "Pepsi 50cl", image: img(16211537, 640, 640), price: 80, qty: 2, storeId: winsville.id, storeSlug: "winsville-grill", storeName: "Winsville Grill" },
  ];
  const barakaItems: OrderItem[] = [
    { productId: supermalt.id, dealId: 1, name: "Supermalt 50cl", image: img(16211537, 640, 640), price: 60, qty: 2, storeId: barakaShop.id, storeSlug: "baraka-shop", storeName: "Baraka Shop" },
    { productId: rice.id, name: "Basmati Rice 1kg", image: img(17546505, 640, 640), price: 160, qty: 1, storeId: barakaShop.id, storeSlug: "baraka-shop", storeName: "Baraka Shop" },
    { productId: oil.id, dealId: 2, name: "Cooking Oil 1L", image: img(36798186, 640, 640), price: 280, qty: 1, storeId: barakaShop.id, storeSlug: "baraka-shop", storeName: "Baraka Shop" },
  ];

  const logNyama: StatusEntry[] = [
    { status: "placed", at: ago(48).toISOString() },
    { status: "accepted", at: ago(47.9).toISOString() },
    { status: "preparing", at: ago(47.8).toISOString() },
    { status: "ready", at: ago(47.4).toISOString() },
    { status: "on_the_way", at: ago(47.3).toISOString(), note: "Otis Mwangi picked up" },
    { status: "delivered", at: ago(47.1).toISOString(), note: "OTP verified" },
  ];

  await db.insert(orders).values([
    {
      orderNo: "KM-RFK-4821", zoneId: rafiki.id, storeId: winsville.id, flowType: "menu",
      customerName: "Achieng Omondi", customerPhone: "0722000111", address: "Block C, near the kiosk",
      items: nyamaItems, subtotal: 860, deliveryFee: 100, total: 960,
      paymentMethod: "mpesa", paymentStatus: "paid", status: "delivered", deliveryOtp: "482193",
      publicToken: "6f1c9a2e4b7d8051c3a9e6f2d4b18c07",
      riderId: otis.id, statusLog: logNyama, createdAt: ago(48), updatedAt: ago(47.1),
    },
    {
      orderNo: "KM-RFK-5137", zoneId: rafiki.id, storeId: barakaShop.id, flowType: "shop",
      customerName: "Achieng Omondi", customerPhone: "0722000111", address: "Block C, near the kiosk",
      items: barakaItems, subtotal: 560, deliveryFee: 80, total: 640,
      paymentMethod: "cod", paymentStatus: "pending", status: "accepted", deliveryOtp: "731284",
      publicToken: "b83e5d1a07c94f26e8a3d5b19c7f042e",
      statusLog: [
        { status: "placed", at: ago(0.7).toISOString() },
        { status: "accepted", at: ago(0.55).toISOString() },
      ],
      createdAt: ago(0.7), updatedAt: ago(0.55),
    },
  ]);

  /* ---------- marketplace listings ---------- */

  await db.insert(listings).values([
    { title: "Hendrickson bike — like new", description: "Rarely ridden, serviced last month. Ideal for school runs.", price: 12500, category: "Bikes", condition: "Used", image: img(29884336, 800, 600), zoneId: rafiki.id, sellerName: "Kiprop", sellerPhone: "254733111222", isNegotiable: true, createdAt: ago(3) },
    { title: "iPhone 11 64GB — unlocked", description: "Battery 87%. Box and cable included.", price: 18000, category: "Phones", condition: "Used", image: img(4828816, 800, 600), zoneId: rafiki.id, sellerName: "Amina", sellerPhone: "254733222333", createdAt: ago(8) },
    { title: "3-seater sofa, light wear", description: "Moving abroad, selling cheap. Pickup only.", price: 7500, category: "Furniture", condition: "Used", image: img(18882063, 800, 600), zoneId: rafiki.id, sellerName: "Juma", sellerPhone: "254733333444", isNegotiable: true, createdAt: ago(20) },
    { title: "Acoustic guitar + case", description: "Yamaha F310, fresh strings.", price: 4500, category: "Music", condition: "Used", image: img(13742518, 800, 600), zoneId: rafiki.id, sellerName: "Kevin B.", sellerPhone: "254733444555", createdAt: ago(30) },
    { title: "Vintage radio & table lamps", description: "Working radio, two brass lamps. Perfect for a reading corner.", price: 3000, category: "Electronics", condition: "Used", image: img(27555698, 800, 600), zoneId: rafiki.id, sellerName: "Neema", sellerPhone: "254733555666", isNegotiable: true, createdAt: ago(50) },
    { title: "Sukuma wiki — 50kg crate", description: "Harvested this morning from my shamba. Bulk buyers welcome.", price: 2500, category: "Farm produce", condition: "New", image: img(34700570, 800, 600), zoneId: rafiki.id, sellerName: "Mama Wanjiku", sellerPhone: "254733666888", isNegotiable: true, createdAt: ago(6) },
    { title: "Kienyeji chicken — 10 birds", description: "Free-range, well-fed. Sold as a batch or individually.", price: 800, category: "Livestock", condition: "New", image: img(15645054, 800, 600), zoneId: rafiki.id, sellerName: "Kibet Farm", sellerPhone: "254733777999", isNegotiable: true, createdAt: ago(12) },
    { title: "Schwinn red bike", description: "Solid frame, new tyres.", price: 9000, category: "Bikes", condition: "Used", image: img(4828814, 800, 600), zoneId: rafiki.id, sellerName: "Otieno", sellerPhone: "254733666777", isSold: true, createdAt: ago(96) },
  ]);

  /* ---------- services (listing flow, booking-shaped) ---------- */

  /* Portfolio photography is downloaded into public/img (Wikimedia Commons,
     CC-licensed) so the demo runs offline: svc-salon-*, svc-plumbing-*,
     svc-laundry-*, svc-tutor-*, svc-events-*, svc-movers-*. The first photo in
     each set is also the listing cover, so a card shows real work rather than
     a placeholder. */
  const photoSet = (listingId: number, base: string, captions: string[]) =>
    captions.map((caption, i) => ({
      listingId,
      image: `/img/svc-${base}-${i + 1}.jpg`,
      caption,
      sortOrder: i,
    }));

  const [plumber, salon, laundryService, tutor, events, movers] = await db
    .insert(listings)
    .values([
      { kind: "service", title: "Fundi wa maji — plumbing & repairs", description: "Leaks, blocked drains, tank installation. Same-day callouts around Rafiki.", price: 500, rateNote: "From KSh 500 · callout", category: "Fundi & repairs", condition: "New", image: "/img/svc-plumbing-1.jpg", zoneId: rafiki.id, sellerName: "Joseph M.", sellerPhone: "254744111222", createdAt: ago(4) },
      { kind: "service", title: "Salon & braiding at home", description: "Braids, cornrows, nails. I come to you with everything.", price: 800, rateNote: "From KSh 800 · at yours", category: "Salon & barber", condition: "New", image: "/img/svc-salon-1.jpg", zoneId: rafiki.id, sellerName: "Shiro Beauty", sellerPhone: "254744222333", createdAt: ago(9) },
      { kind: "service", title: "Laundry & ironing, picked up", description: "Weekly wash, iron and fold. Collection and delivery included.", price: 300, rateNote: "KSh 300/kg · door to door", category: "Laundry & cleaning", condition: "New", image: "/img/svc-laundry-1.jpg", zoneId: rafiki.id, sellerName: "Fresh Fold", sellerPhone: "254744333444", createdAt: ago(15) },
      { kind: "service", title: "Maths & sciences tutor", description: "Form 1–4, KCSE prep. Evenings and weekends, home visits.", price: 1000, rateNote: "KSh 1,000/hr · home visits", category: "Tutoring", condition: "New", image: "/img/svc-tutor-1.jpg", zoneId: rafiki.id, sellerName: "Mr. Njoroge", sellerPhone: "254744444555", createdAt: ago(26) },
      { kind: "service", title: "DJ & photography for events", description: "Sound, lights and photos for birthdays, weddings and funerals.", price: 8000, rateNote: "From KSh 8,000 · per event", category: "Events & media", condition: "New", image: "/img/svc-events-1.jpg", zoneId: rafiki.id, sellerName: "Vibe Studios", sellerPhone: "254744555666", isNegotiable: true, createdAt: ago(40) },
      { kind: "service", title: "Movers — pickups & house moves", description: "Two-man team with a pickup. Within Rafiki and to town.", price: 2000, rateNote: "From KSh 2,000 · per trip", category: "Transport & moving", condition: "New", image: "/img/svc-movers-1.jpg", zoneId: rafiki.id, sellerName: "Onge Transport", sellerPhone: "254744666777", createdAt: ago(55) },
    ])
    .returning();

  await db.insert(servicePhotos).values([
    ...photoSet(plumber.id, "plumbing", [
      "A callout on the Rafiki blocks",
      "Trench work for a new water line",
      "Replacing a burst section",
      "Old galvanised pipe out, new line in",
    ]),
    ...photoSet(salon.id, "salon", [
      "Knotless braids, finished at the client's home",
      "Braiding with extensions — four hours, one sitting",
      "Cornrows for a young client",
      "Plaiting, wash and finish",
    ]),
    ...photoSet(laundryService.id, "laundry", [
      "Wash, iron and fold — the weekly bundle",
      "Press finish on office shirts",
      "Every shirt pressed and ready",
      "Back from the wash, ready to return",
    ]),
    ...photoSet(tutor.id, "tutor", [
      "A Form 4 maths session",
      "KCSE revision, one on one",
      "Revision with Form 3 and 4 students",
    ]),
    ...photoSet(events.id, "events", [
      "Setting up the booth before the crowd",
      "On the decks for the reception",
      "Photo coverage through the evening",
      "The shoot, mid-event",
    ]),
    ...photoSet(movers.id, "movers", [
      "The pickup, ready for a house move",
      "Loaded up for a single trip",
      "Carrying it all up the stairs",
    ]),
  ]);

  /* ---------- housing ---------- */

  const [flat2br, studio, familyHouse, quietLane] = await db
    .insert(housing)
    .values([
      { title: "2BR flat near Rafiki School", description: "Bright flat with a small balcony. 5-minute walk to the school gate and the bus stage. Borehole water.", image: img(7587828, 1200, 800), rent: 15000, deposit: 30000, bedrooms: 2, bathrooms: 1, amenities: ["Borehole water", "Parking", "Security", "Prepaid meter"], address: "Block A, Rafiki School road", zoneId: rafiki.id, landlordName: "Mr. Kariuki", landlordPhone: "254741000111", status: "verified", manageToken: "demo-flat-2br", landlordUserId: kariukiAccount.id },
      { title: "1BR studio, 5 min from roundabout", description: "Tidy studio with kitchenette. Wi-Fi ready, great for a single student.", image: img(30386991, 1200, 800), rent: 8500, deposit: 17000, bedrooms: 1, bathrooms: 1, amenities: ["Water", "Wi-Fi ready", "Kiosk nearby"], address: "Block F, off the roundabout", zoneId: rafiki.id, landlordName: "Madam Achieng", landlordPhone: "254741000222", status: "verified", manageToken: "demo-studio", landlordUserId: kariukiAccount.id },
      { title: "3BR self-contained with plot", description: "Family house with a small plot. Verified in progress.", image: img(6920439, 1200, 800), rent: 25000, deposit: 50000, bedrooms: 3, bathrooms: 2, amenities: ["Plot", "Parking", "Water"], address: "Block K, upper end", zoneId: rafiki.id, landlordName: "Baraka Estate", landlordPhone: "254741000333", status: "pending", manageToken: "demo-family-3br", landlordUserId: kariukiAccount.id },
      { title: "2BR self-contained, quiet lane", description: "Newly painted, metered. Verification in progress.", image: img(7546648, 1200, 800), rent: 18000, deposit: 36000, bedrooms: 2, bathrooms: 2, amenities: ["Prepaid meter", "Water"], address: "Block D, quiet lane", zoneId: rafiki.id, landlordName: "M. Otieno", landlordPhone: "254741000444", status: "pending", manageToken: "demo-quiet-lane", landlordUserId: kariukiAccount.id },
    ])
    .returning();

  /* Photo tours, downloaded into public/img (Wikimedia Commons, CC-licensed)
     so the demo works offline. Captions describe the room, the way a landlord
     would walk a tenant through the unit. */
  await db.insert(housingPhotos).values([
    { housingId: flat2br.id, image: flat2br.image!, caption: "The flat", sortOrder: 0 },
    { housingId: flat2br.id, image: "/img/house1-bedroom.jpg", caption: "Main bedroom", sortOrder: 1 },
    { housingId: flat2br.id, image: "/img/house1-kitchen.jpg", caption: "Kitchen and dining", sortOrder: 2 },
    { housingId: flat2br.id, image: "/img/house1-bath.jpg", caption: "Bathroom", sortOrder: 3 },

    { housingId: studio.id, image: studio.image!, caption: "The studio", sortOrder: 0 },
    { housingId: studio.id, image: "/img/house2-bedroom.jpg", caption: "Sleeping area", sortOrder: 1 },
    { housingId: studio.id, image: "/img/house2-kitchen.jpg", caption: "Kitchenette", sortOrder: 2 },
    { housingId: studio.id, image: "/img/house2-bath.jpg", caption: "Bathroom", sortOrder: 3 },

    { housingId: familyHouse.id, image: familyHouse.image!, caption: "The house and plot", sortOrder: 0 },
    { housingId: familyHouse.id, image: "/img/house3-living.jpg", caption: "Sitting room", sortOrder: 1 },
    { housingId: familyHouse.id, image: "/img/house3-bedroom.jpg", caption: "Main bedroom", sortOrder: 2 },
    { housingId: familyHouse.id, image: "/img/house3-kitchen.jpg", caption: "Kitchen", sortOrder: 3 },
    { housingId: familyHouse.id, image: "/img/house3-bath.jpg", caption: "Family bathroom", sortOrder: 4 },

    { housingId: quietLane.id, image: quietLane.image!, caption: "On the quiet lane", sortOrder: 0 },
    { housingId: quietLane.id, image: "/img/house4-living.jpg", caption: "Living room", sortOrder: 1 },
    { housingId: quietLane.id, image: "/img/house4-bedroom.jpg", caption: "Second bedroom", sortOrder: 2 },
    { housingId: quietLane.id, image: "/img/house4-kitchen.jpg", caption: "Dining area", sortOrder: 3 },
    { housingId: quietLane.id, image: "/img/house4-bath.jpg", caption: "Bathroom", sortOrder: 4 },
  ]);

  await db.insert(viewingRequests).values([
    { housingId: flat2br.id, name: "Brian W.", phone: "0790123456", preferredDate: "Saturday, 10am", message: "Two of us would share.", status: "new" },
  ]);

  /* ---------- banners ---------- */

  await db.insert(banners).values([
    { title: "Mtaani Fridays", subtitle: "20% off groceries at Baraka Shop, every Friday. Stock up before the week eats it all.", image: img(19138180, 1600, 760), ctaText: "Shop Baraka", ctaLink: "/store/baraka-shop", zoneId: rafiki.id, startsAt: ago(2), endsAt: later(168), sortOrder: 1 },
    { title: "Grill season at Winsville", subtitle: "Nyama Choma now delivered to your gate — still sizzling.", image: img(7462841, 1600, 760), ctaText: "See the menu", ctaLink: "/store/winsville-grill", zoneId: rafiki.id, startsAt: ago(2), endsAt: later(200), sortOrder: 2 },
    { title: "30 minutes, every time", subtitle: "Trusted boda riders deliver your whole order. OTP-secured handoff, live status.", image: img(30661401, 1600, 760), ctaText: "Meet the stores", ctaLink: "#stores", zoneId: rafiki.id, startsAt: ago(2), endsAt: later(240), sortOrder: 3 },
    { title: "Sell anything near you", subtitle: "Post in 60 seconds. Deal face-to-face, no middleman.", image: img(18882063, 1600, 760), ctaText: "Post a listing", ctaLink: "/marketplace", zoneId: rafiki.id, startsAt: ago(2), endsAt: later(300), sortOrder: 4 },
  ]);

  /* ---------- settings ---------- */

  await db.insert(settings).values([
    { key: "site_name", value: "KijijiMall" },
    { key: "tagline", value: "Your mtaani, one app." },
    { key: "whatsapp", value: "254700000000" },
    { key: "primary", value: "#0B7A55" },
    { key: "accent", value: "#E8611C" },
    { key: "radius", value: "1.25rem" },
    { key: "commission", value: "10" },
    { key: "mpesa_till", value: "848484" },
    { key: "footer_note", value: "KijijiMall is not a party to marketplace transactions. Always meet in a public place and inspect before you pay." },
    { key: "nav", value: JSON.stringify([
      { label: "Stores", href: "#stores" },
      { label: "Hot deals", href: "#deals" },
      { label: "Marketplace", href: "/marketplace" },
      { label: "Houses", href: "/housing" },
      { label: "Orders", href: "/orders" },
    ]) },
    { key: "delivery_bands", value: JSON.stringify([
      { label: "Rafiki centre (< 1km)", fee: 60 },
      { label: "Mid zone (1–3km)", fee: 100 },
      { label: "Far zone (3km+)", fee: 150 },
    ]) },
  ]);

  await db.insert(homepageSections).values([
    { key: "banners", label: "Promo banners", sortOrder: 1 },
    { key: "types", label: "Business types", sortOrder: 2 },
    { key: "reorder", label: "Order again", sortOrder: 3 },
    { key: "deals", label: "Hot deals", sortOrder: 4 },
    { key: "stores", label: "Stores in zone", sortOrder: 5 },
    { key: "services", label: "Services near you", sortOrder: 6 },
    { key: "housing", label: "Vacant houses", sortOrder: 7 },
    { key: "community", label: "Community board", sortOrder: 8 },
  ]);

  /* ---------- store enhancements seed data ---------- */

  // Store photos
  await db.insert(storePhotos).values([
    { storeId: barakaShop.id, image: img(101, 400, 300), caption: "Inside the shop", sortOrder: 0 },
    { storeId: barakaShop.id, image: img(102, 400, 300), caption: "Fresh produce section", sortOrder: 1 },
    { storeId: barakaShop.id, image: img(103, 400, 300), caption: "Beverages aisle", sortOrder: 2 },
    { storeId: winsville.id, image: img(104, 400, 300), caption: "Grill station", sortOrder: 0 },
    { storeId: winsville.id, image: img(105, 400, 300), caption: "Dining area", sortOrder: 1 },
    { storeId: bakers.id, image: img(106, 400, 300), caption: "Ovens", sortOrder: 0 },
    { storeId: bakers.id, image: img(107, 400, 300), caption: "Pastry display", sortOrder: 1 },
  ]);

  // Store reviews
  await db.insert(storeReviews).values([
    { storeId: barakaShop.id, customerName: "Achieng O.", customerPhone: "0722000111", rating: 50, comment: "Fast delivery and fresh groceries. My go-to for daily essentials.", isVerified: true },
    { storeId: barakaShop.id, customerName: "Brian K.", customerPhone: "0722000222", rating: 45, comment: "Good prices, though sometimes out of stock on popular items.", isVerified: true },
    { storeId: barakaShop.id, customerName: "Mary W.", customerPhone: "0722000333", rating: 48, comment: "Very reliable. The rider always calls before arriving.", isVerified: true },
    { storeId: winsville.id, customerName: "John D.", customerPhone: "0722000444", rating: 47, comment: "Best nyama choma in Rafiki! The portions are generous.", isVerified: true },
    { storeId: winsville.id, customerName: "Lucy M.", customerPhone: "0722000555", rating: 49, comment: "Food always arrives hot. The fries are amazing!", isVerified: true },
    { storeId: bakers.id, customerName: "Sarah N.", customerPhone: "0722000666", rating: 50, comment: "Fresh bread every morning. My kids love their mandazi.", isVerified: true },
  ]);

  // Store announcements
  await db.insert(storeAnnouncements).values([
    { storeId: barakaShop.id, title: "Weekend Special", message: "20% off all groceries this Saturday and Sunday! Stock up now.", priority: 3 },
    { storeId: winsville.id, title: "New Menu Item", message: "Try our new BBQ chicken platter - smoky and tender!", priority: 2 },
    { storeId: bakers.id, title: "Morning Fresh", message: "Bread comes out at 5am daily. First 10 customers get a free croissant!", priority: 1 },
  ]);

  // Update stores with operating hours
  await db.update(stores).set({
    operatingHours: [
      { day: "Monday", open: "8:00 AM", close: "8:00 PM", isClosed: false },
      { day: "Tuesday", open: "8:00 AM", close: "8:00 PM", isClosed: false },
      { day: "Wednesday", open: "8:00 AM", close: "8:00 PM", isClosed: false },
      { day: "Thursday", open: "8:00 AM", close: "8:00 PM", isClosed: false },
      { day: "Friday", open: "8:00 AM", close: "9:00 PM", isClosed: false },
      { day: "Saturday", open: "9:00 AM", close: "9:00 PM", isClosed: false },
      { day: "Sunday", open: "10:00 AM", close: "6:00 PM", isClosed: false },
    ],
  }).where(eq(stores.id, barakaShop.id));

  await db.update(stores).set({
    operatingHours: [
      { day: "Monday", open: "10:00 AM", close: "10:00 PM", isClosed: false },
      { day: "Tuesday", open: "10:00 AM", close: "10:00 PM", isClosed: false },
      { day: "Wednesday", open: "10:00 AM", close: "10:00 PM", isClosed: false },
      { day: "Thursday", open: "10:00 AM", close: "10:00 PM", isClosed: false },
      { day: "Friday", open: "10:00 AM", close: "11:00 PM", isClosed: false },
      { day: "Saturday", open: "11:00 AM", close: "11:00 PM", isClosed: false },
      { day: "Sunday", open: "12:00 PM", close: "9:00 PM", isClosed: false },
    ],
  }).where(eq(stores.id, winsville.id));

  console.log(
    `Seeded: zone=${rafiki.id} stores=7 riders=3 consults=3 users (shop=${peterBaraka.id}, pharmacy=${sarahChemist.id}, menu=${jamesGrill.id}, reorder=${graceWater.id}, service=${josephAccount.id}, admin=${wanjiru.id}, landlord=${kariukiAccount.id})`
  );
  console.log(
    "Housing manage links:\n" +
      "  /housing/1/manage?token=demo-flat-2br\n" +
      "  /housing/2/manage?token=demo-studio\n" +
      "  /housing/3/manage?token=demo-family-3br\n" +
      "  /housing/4/manage?token=demo-quiet-lane"
  );
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
