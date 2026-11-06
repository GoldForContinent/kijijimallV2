import type { BusinessGroup, FlowType } from "@/db/schema";

export type { BusinessGroup, FlowType };

/* ==========================================================================
   The business catalogue — one source of truth.

   Every trade we support is declared here once: its flow (which decides the
   dashboard and the storefront layout), its group (how it is presented on the
   homepage and at signup), and the starter categories a new store is seeded
   with. The DB seed, the signup wizard and the catalogue page all read from
   this, so they can never drift apart.
   ========================================================================== */

export interface CatalogueEntry {
  name: string;
  slug: string;
  icon: string;
  flowType: FlowType;
  group: BusinessGroup;
  /** shown on the signup picker — states the consequence of the choice */
  blurb: string;
  starterCategories: string[];
}

export interface GroupMeta {
  key: BusinessGroup;
  label: string;
  /** what the customer sees */
  tagline: string;
  /** what a vendor is promised */
  vendorPitch: string;
  /** the outcome the signup wizard shows on the selected card */
  outcome: string;
}

export const GROUPS: GroupMeta[] = [
  {
    key: "shop",
    label: "Sell products",
    tagline: "Groceries, hardware, beauty, baby — buy by the item and get it delivered.",
    vendorPitch: "A catalogue with cart, checkout and delivery.",
    outcome:
      "You'll get a shop dashboard: list products, set prices, toggle stock, and accept orders that come in with a rider.",
  },
  {
    key: "food",
    label: "Serve food & drinks",
    tagline: "Hot meals, snacks and coffee from kitchens around you.",
    vendorPitch: "A menu with options, prep time and a 'preparing' status.",
    outcome:
      "You'll get a menu dashboard: organise dishes into sections, add choices and add-ons, set prep time, and flip busy mode when the kitchen is slammed.",
  },
  {
    key: "reorder",
    label: "Repeat delivery",
    tagline: "Water, gas, milk and bread — one tap and it's on the way again.",
    vendorPitch: "One-tap repeat ordering with delivery windows.",
    outcome:
      "You'll get a repeat-delivery dashboard: publish your refill items, set delivery windows, and see regulars' repeat orders.",
  },
  {
    key: "listing",
    label: "List & connect",
    tagline: "Second-hand, farm produce, livestock — deal directly, no middleman.",
    vendorPitch: "Listings and enquiries. Buyers contact you directly.",
    outcome:
      "You'll get a listings dashboard: post items, mark them sold, renew them, and read the enquiries that come in. No cart, no delivery — you close the deal yourself.",
  },
  {
    key: "services",
    label: "Offer a service",
    tagline: "Fundis, salons, laundry, tutors, cleaners — book a pro near you.",
    vendorPitch: "A service listing with a booking request inbox.",
    outcome:
      "You'll get a services dashboard: describe what you do, set your rates and coverage, and manage booking requests.",
  },
  {
    key: "pharmacy",
    label: "Pharmacy",
    tagline: "Consult a pharmacist, or send your prescription for review.",
    vendorPitch: "A consult inbox, prescription review, and a curated OTC shelf.",
    outcome:
      "You'll get a pharmacy dashboard: answer consultations, review uploaded prescriptions, and manage a curated over-the-counter shelf. Medicines are never sold without review.",
  },
  {
    key: "housing",
    label: "Rent out property",
    tagline: "Vacant houses and apartments, checked before they go live.",
    vendorPitch: "Property listings with viewing requests and verification.",
    outcome:
      "You'll get a property dashboard: list units, receive viewing requests, and track which listings KijijiMall has verified.",
  },
];

export const GROUP_BY_KEY: Record<BusinessGroup, GroupMeta> = GROUPS.reduce(
  (acc, g) => {
    acc[g.key] = g;
    return acc;
  },
  {} as Record<BusinessGroup, GroupMeta>
);

export const CATALOGUE: CatalogueEntry[] = [
  /* ---------- sell products (shop flow: cart + checkout + delivery) ---------- */
  {
    name: "Minimart",
    slug: "minimart",
    icon: "store",
    flowType: "shop",
    group: "shop",
    blurb: "Groceries, drinks and household essentials.",
    starterCategories: ["Groceries", "Drinks", "Household", "Personal Care"],
  },
  {
    name: "Duka / kiosk",
    slug: "duka",
    icon: "store",
    flowType: "shop",
    group: "shop",
    blurb: "Corner-shop staples at kiosk prices.",
    starterCategories: ["Snacks", "Drinks", "Household"],
  },
  {
    name: "Bakery",
    slug: "bakery",
    icon: "croissant",
    flowType: "shop",
    group: "shop",
    blurb: "Bread, pastries and cakes.",
    starterCategories: ["Bread", "Pastries", "Cakes"],
  },
  {
    name: "Butchery",
    slug: "butchery",
    icon: "beef",
    flowType: "shop",
    group: "shop",
    blurb: "Meat by the kilo or the cut.",
    starterCategories: ["Beef", "Goat", "Chicken", "Offals"],
  },
  {
    name: "Greengrocer",
    slug: "greengrocer",
    icon: "carrot",
    flowType: "shop",
    group: "shop",
    blurb: "Vegetables and fruit, straight from the market.",
    starterCategories: ["Vegetables", "Fruit", "Herbs"],
  },
  {
    name: "Fishmonger",
    slug: "fishmonger",
    icon: "fish",
    flowType: "shop",
    group: "shop",
    blurb: "Fresh and fried fish.",
    starterCategories: ["Fresh Fish", "Fried Fish", "Seafood"],
  },
  {
    name: "Water & beverages",
    slug: "water-shop",
    icon: "droplets",
    flowType: "shop",
    group: "shop",
    blurb: "Bottled water, sodas and juices.",
    starterCategories: ["Water", "Sodas", "Juices"],
  },
  {
    name: "Hardware",
    slug: "hardware",
    icon: "hammer",
    flowType: "shop",
    group: "shop",
    blurb: "Building supplies, tools and paint.",
    starterCategories: ["Tools", "Paint", "Cement", "Plumbing"],
  },
  {
    name: "Agrovet",
    slug: "agrovet",
    icon: "sprout",
    flowType: "shop",
    group: "shop",
    blurb: "Seeds, fertiliser, feed and animal health.",
    starterCategories: ["Seeds", "Fertiliser", "Animal Feed", "Pesticides"],
  },
  {
    name: "Cosmetics & beauty",
    slug: "cosmetics",
    icon: "sparkles",
    flowType: "shop",
    group: "shop",
    blurb: "Skincare, hair and beauty supplies.",
    starterCategories: ["Skincare", "Hair", "Makeup", "Fragrance"],
  },
  {
    name: "Electronics & phones",
    slug: "electronics",
    icon: "smartphone",
    flowType: "shop",
    group: "shop",
    blurb: "Phones, accessories and small appliances.",
    starterCategories: ["Phones", "Accessories", "Audio", "Appliances"],
  },
  {
    name: "Home & furniture",
    slug: "furniture",
    icon: "sofa",
    flowType: "shop",
    group: "shop",
    blurb: "Furniture, bedding and homeware.",
    starterCategories: ["Furniture", "Bedding", "Kitchenware"],
  },
  {
    name: "Stationery & cyber",
    slug: "stationery",
    icon: "pen-tool",
    flowType: "shop",
    group: "shop",
    blurb: "Books, printing and cyber services.",
    starterCategories: ["Stationery", "Printing", "Cyber"],
  },
  {
    name: "Baby & kids",
    slug: "baby",
    icon: "baby",
    flowType: "shop",
    group: "shop",
    blurb: "Diapers, formula and children's clothes.",
    starterCategories: ["Diapers", "Formula", "Kids Wear", "Toys"],
  },
  {
    name: "Liquor store",
    slug: "liquor",
    icon: "wine",
    flowType: "shop",
    group: "shop",
    blurb: "Beer, wine and spirits. Age-checked.",
    starterCategories: ["Beer", "Wine", "Spirits"],
  },
  {
    name: "Gas depot",
    slug: "gas-depot",
    icon: "flame",
    flowType: "shop",
    group: "shop",
    blurb: "LPG cylinders and accessories.",
    starterCategories: ["Cylinders", "Accessories"],
  },
  {
    name: "Clothing & shoes",
    slug: "clothing",
    icon: "shirt",
    flowType: "shop",
    group: "shop",
    blurb: "Clothes, shoes and bags.",
    starterCategories: ["Men", "Women", "Kids", "Shoes"],
  },

  /* ---------- serve food (menu flow: sections + options + prep time) ---------- */
  {
    name: "Restaurant",
    slug: "restaurant",
    icon: "utensils",
    flowType: "menu",
    group: "food",
    blurb: "A full kitchen with a seated menu.",
    starterCategories: ["Starters", "Mains", "Drinks"],
  },
  {
    name: "Café & coffee",
    slug: "cafe",
    icon: "coffee",
    flowType: "menu",
    group: "food",
    blurb: "Coffee, tea and light bites.",
    starterCategories: ["Coffee", "Tea", "Snacks"],
  },
  {
    name: "Fast food",
    slug: "fast-food",
    icon: "burger",
    flowType: "menu",
    group: "food",
    blurb: "Chips, chicken and quick bites.",
    starterCategories: ["Chips", "Chicken", "Burgers", "Drinks"],
  },
  {
    name: "Food kiosk",
    slug: "food-kiosk",
    icon: "soup",
    flowType: "menu",
    group: "food",
    blurb: "Kibandaski plates and daily specials.",
    starterCategories: ["Breakfast", "Lunch", "Drinks"],
  },
  {
    name: "Caterer",
    slug: "caterer",
    icon: "chef-hat",
    flowType: "menu",
    group: "food",
    blurb: "Events and bulk orders, booked ahead.",
    starterCategories: ["Buffet", "Platters", "Desserts"],
  },
  {
    name: "Hotel & lodge kitchen",
    slug: "hotel-kitchen",
    icon: "building",
    flowType: "menu",
    group: "food",
    blurb: "In-house kitchen open to orders.",
    starterCategories: ["Breakfast", "Mains", "Drinks"],
  },
  {
    name: "Home cook",
    slug: "home-cook",
    icon: "cooking-pot",
    flowType: "menu",
    group: "food",
    blurb: "Home kitchen, small batch, cooked to order.",
    starterCategories: ["Mains", "Sides", "Desserts"],
  },

  /* ---------- repeat delivery (reorder flow: one tap) ---------- */
  {
    name: "Water refill",
    slug: "water",
    icon: "droplets",
    flowType: "reorder",
    group: "reorder",
    blurb: "20-litre refills on a standing order.",
    starterCategories: ["Refills"],
  },
  {
    name: "LPG gas refill",
    slug: "gas-refill",
    icon: "flame",
    flowType: "reorder",
    group: "reorder",
    blurb: "Cylinder exchanges at the gate.",
    starterCategories: ["Refills"],
  },
  {
    name: "Milk delivery",
    slug: "milk",
    icon: "milk",
    flowType: "reorder",
    group: "reorder",
    blurb: "Daily or weekly milk rounds.",
    starterCategories: ["Fresh Milk", "Yoghurt"],
  },
  {
    name: "Bread & newspaper",
    slug: "bread-news",
    icon: "newspaper",
    flowType: "reorder",
    group: "reorder",
    blurb: "A morning drop, every morning.",
    starterCategories: ["Bread", "Newspapers"],
  },

  /* ---------- list & connect (listing flow: no cart) ---------- */
  {
    name: "Second-hand dealer",
    slug: "second-hand",
    icon: "tag",
    flowType: "shop",
    group: "listing",
    blurb: "Refurbished phones, furniture and more.",
    starterCategories: ["Phones", "Furniture", "Appliances"],
  },
  {
    name: "Farm produce",
    slug: "farm-produce",
    icon: "wheat",
    flowType: "listing",
    group: "listing",
    blurb: "Bulk harvest and farm goods, sold direct.",
    starterCategories: [],
  },
  {
    name: "Livestock & poultry",
    slug: "livestock",
    icon: "egg",
    flowType: "listing",
    group: "listing",
    blurb: "Cattle, goats, chickens and eggs.",
    starterCategories: [],
  },
  {
    name: "Marketplace seller",
    slug: "marketplace",
    icon: "tag",
    flowType: "listing",
    group: "listing",
    blurb: "Anything you want to sell to neighbours.",
    starterCategories: [],
  },

  /* ---------- services (listing flow, booking-shaped) ---------- */
  {
    name: "Fundi & repairs",
    slug: "fundi",
    icon: "wrench",
    flowType: "listing",
    group: "services",
    blurb: "Plumbing, electrical, carpentry, welding.",
    starterCategories: [],
  },
  {
    name: "Salon & barber",
    slug: "salon",
    icon: "scissors",
    flowType: "listing",
    group: "services",
    blurb: "Hair, nails and grooming.",
    starterCategories: [],
  },
  {
    name: "Laundry & cleaning",
    slug: "laundry",
    icon: "shirt",
    flowType: "listing",
    group: "services",
    blurb: "Wash, iron and house cleaning.",
    starterCategories: [],
  },
  {
    name: "Tutoring",
    slug: "tutoring",
    icon: "graduation-cap",
    flowType: "listing",
    group: "services",
    blurb: "Home tuition and exam coaching.",
    starterCategories: [],
  },
  {
    name: "Events & media",
    slug: "events",
    icon: "camera",
    flowType: "listing",
    group: "services",
    blurb: "DJs, photographers, MCs and décor.",
    starterCategories: [],
  },
  {
    name: "Transport & moving",
    slug: "transport",
    icon: "truck",
    flowType: "listing",
    group: "services",
    blurb: "Movers, boda and deliveries.",
    starterCategories: [],
  },
  {
    name: "Other service",
    slug: "other-service",
    icon: "hand",
    flowType: "listing",
    group: "services",
    blurb: "Any other trade you offer.",
    starterCategories: [],
  },

  /* ---------- pharmacy (consult-first, never a free cart) ---------- */
  {
    name: "Pharmacy",
    slug: "pharmacy",
    icon: "cross",
    flowType: "pharmacy",
    group: "pharmacy",
    blurb: "Consultations, prescriptions and a safe OTC shelf.",
    starterCategories: ["OTC", "First Aid", "Personal Care", "Vitamins"],
  },

  /* ---------- housing ---------- */
  {
    name: "Landlord & host",
    slug: "housing",
    icon: "home",
    flowType: "housing",
    group: "housing",
    blurb: "Vacant houses, apartments and short stays.",
    starterCategories: [],
  },
];

export const CATALOGUE_BY_SLUG: Record<string, CatalogueEntry> = CATALOGUE.reduce(
  (acc, c) => {
    acc[c.slug] = c;
    return acc;
  },
  {} as Record<string, CatalogueEntry>
);

/** Business types that get a real storefront page (a cart, a menu or a
    reorder button) as opposed to a listing-only row on the board. */
export const STORE_FLOWS: FlowType[] = ["shop", "menu", "reorder", "pharmacy"];

export function isStoreFlow(flow: FlowType): boolean {
  return STORE_FLOWS.includes(flow);
}

/** Where the dashboard for a flow lives, for routing after signup. */
export const DASHBOARD_LABEL: Record<FlowType, string> = {
  shop: "Shop dashboard",
  menu: "Menu dashboard",
  reorder: "Repeat-delivery dashboard",
  listing: "Listings dashboard",
  housing: "Property dashboard",
  pharmacy: "Pharmacy dashboard",
};

/* ---------- pharmacy: the over-the-counter boundary ---------- */

/** Categories a chemist may sell without a prescription. Anything a pharmacy
    lists outside these is a prescription line: it is never browsable, never
    added to a cart, and never even sent to the browser. */
export const PHARMACY_OTC_CATEGORIES = [
  "otc",
  "first aid",
  "first-aid",
  "personal care",
  "vitamins",
  "hygiene",
];

export function isPharmacyOtc(categoryName: string): boolean {
  const n = categoryName.toLowerCase();
  return PHARMACY_OTC_CATEGORIES.some((k) => n.includes(k));
}
