import {
  pgTable,
  serial,
  integer,
  text,
  boolean,
  jsonb,
  timestamp,
  date,
  numeric,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

/* ---------- helpers ---------- */

const createdAt = () =>
  timestamp("created_at", { withTimezone: true, mode: "date" })
    .notNull()
    .$defaultFn(() => new Date());

/* ---------- order item shape (json) ---------- */

export interface OrderItem {
  productId: number;
  dealId?: number;
  name: string;
  image?: string;
  price: number; // resolved unit price in KES
  basePrice?: number; // what the vendor earns (online price - platform fee)
  platformFee?: number; // what KijijiMall earns on this unit
  qty: number;
  options?: string;
  storeId: number;
  storeSlug: string;
  storeName: string;
}

export interface StatusEntry {
  status: string;
  at: string;
  note?: string;
}

export interface ProductOption {
  id: string;
  label: string;
  required: boolean;
  choices: { label: string; price: number }[];
}

/* ---------- tables ---------- */

export const zones = pgTable("zones", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: createdAt(),
});

/* The six order flows. This is the contract: a business type picks a flow,
   and the flow picks the dashboard and the storefront layout. A restaurant
   and a minimart never see the same console because they sit on different
   flows. */
export const FLOW_TYPES = [
  "shop", // catalogue → cart → checkout → deliver
  "menu", // sections + options + prep time → "preparing"
  "reorder", // one-tap repeat, delivery window
  "listing", // post → enquiry → deal direct (no cart)
  "housing", // list property → viewing request → verify
  "pharmacy", // consult / prescription / ticket — never a free cart
] as const;

export type FlowType = (typeof FLOW_TYPES)[number];

/* Business types are grouped by *intent* on the homepage and at signup, so a
   person picking their trade sees "Sell products / Serve food / …" rather
   than a wall of 28 names. */
export const BUSINESS_GROUPS = [
  "shop", // Sell products
  "food", // Serve food & drinks
  "reorder", // Repeat delivery
  "listing", // List & connect
  "services", // Offer a service
  "pharmacy", // Pharmacy
  "housing", // Rent out property
] as const;

export type BusinessGroup = (typeof BUSINESS_GROUPS)[number];

export const businessTypes = pgTable("business_types", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  icon: text("icon").notNull().default("store"),
  flowType: text("flow_type", { enum: FLOW_TYPES }).notNull().default("shop"),
  group: text("group", { enum: BUSINESS_GROUPS }).notNull().default("shop"),
  /* short line shown on the signup picker so the consequence of the choice
     is obvious before the account is created */
  blurb: text("blurb"),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  starterCategories: jsonb("starter_categories") .$type<string[]>()
    .notNull()
    .default([]),
});

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  username: text("username").unique(),
  phone: text("phone").notNull(),
  email: text("email").unique(),
  /* profile details captured at signup; nullable only because demo/legacy
     accounts predate the 18+ gate */
  sex: text("sex", { enum: ["female", "male", "other", "prefer_not_to_say"] }),
  dateOfBirth: text("date_of_birth"), // YYYY-MM-DD
  /* scrypt hash, "salt:derived". Null for demo accounts, which keep the
     one-tap login path. */
  passwordHash: text("password_hash"),
  role: text("role", {
    enum: ["customer", "vendor", "rider", "admin", "landlord"],
  })
    .notNull()
    .default("customer"),
  storeId: integer("store_id"),
  /* account lifecycle — enforced in getSessionUser, so a ban takes effect on
     the next request without waiting for the cookie to expire */
  status: text("status", { enum: ["active", "suspended", "banned", "deleted"] })
    .notNull()
    .default("active"),
  statusReason: text("status_reason"),
  statusChangedAt: timestamp("status_changed_at", { withTimezone: true, mode: "date" }),
  /* a suspension with an end date lifts itself; null means indefinite */
  suspendedUntil: timestamp("suspended_until", { withTimezone: true, mode: "date" }),
  /* KYC light: vendors and riders confirm their identity with the admin */
  isVerified: boolean("is_verified").notNull().default(false),
  verifiedAt: timestamp("verified_at", { withTimezone: true, mode: "date" }),
  verifiedBy: integer("verified_by").references((): AnyPgColumn => users.id, { onDelete: "set null" }),
  /* bumped to sign the account out of every device (password reset, ban) */
  sessionVersion: integer("session_version").notNull().default(0),
  /* set when an admin hands out a temporary password */
  mustChangePassword: boolean("must_change_password").notNull().default(false),
  /* soft delete: PII stripped, order history kept */
  anonymisedAt: timestamp("anonymised_at", { withTimezone: true, mode: "date" }),
  deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true, mode: "date" }),
  lastFailedLoginAt: timestamp("last_failed_login_at", { withTimezone: true, mode: "date" }),
  failedLoginCount: integer("failed_login_count").notNull().default(0),
  createdAt: createdAt(),
});

export const stores = pgTable("stores", {
  id: serial("id").primaryKey(),
  zoneId: integer("zone_id").references(() => zones.id).notNull(),
  businessTypeId: integer("business_type_id")
    .references(() => businessTypes.id)
    .notNull(),
  /* the vendor account that owns this store; null for seeded partners */
  ownerId: integer("owner_id").references(() => users.id),
  /* who the vendor is, for the agreement and for any dispute */
  legalName: text("legal_name"),
  registrationNumber: text("registration_number"),
  /* where the platform sends the fee request (defaults to the account phone) */
  feePhone: text("fee_phone"),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  tagline: text("tagline"),
  description: text("description"),
  cover: text("cover"),
  phone: text("phone"),
  /* ---- settlement model (Model B: per-product markup, invisible to buyer) ---- */
  /* the vendor's M-Pesa sub-till under the master paybill (e.g. "848484-1").
     STK push is sent to this till, so the customer pays the vendor directly
     and KijijiMall never holds customer money. */
  mpesaTill: text("mpesa_till"),
  /* the markup percentage this vendor agreed to at onboarding (e.g. 10 = 10%).
     online_price = base_price * (1 + markup% / 100).
     platform_fee = online_price - base_price. */
  markupPercent: integer("markup_percent").notNull().default(5),
  /* ---- negotiated monetization plan (per-store, toggled by admin, not hard-coded by flow) ----
     Plans:
       markup       — customer pays base×(1+%), you keep the spread
       commission   — customer pays vendor's price, you take % from payout
       subscription — flat monthly fee (+ optional small commission)
       lead_fee     — fee per confirmed booking
       free         — no fee (e.g. listing-only sellers)
     Admin can switch the plan monthly; existing orders keep the fee frozen
     at order time. */
  monetizationPlan: text("monetization_plan", {
    enum: ["markup", "commission", "subscription", "lead_fee", "free"],
  })
    .notNull()
    .default("markup"),
  /* hybrid markup guardrails: fee = clamp(base×%, floor, cap). Keeps cheap
     groceries affordable (small fee) while big-ticket items don't explode. */
  markupFloorKes: integer("markup_floor_kes").notNull().default(5),
  markupCapKes: integer("markup_cap_kes").notNull().default(50),
  commissionPercent: integer("commission_percent").notNull().default(3),
  subscriptionKes: integer("subscription_kes").notNull().default(1500),
  subscriptionItemLimit: integer("subscription_item_limit").notNull().default(200),
  bookingFeeKes: integer("booking_fee_kes").notNull().default(80),
  planActiveFrom: timestamp("plan_active_from", { withTimezone: true, mode: "date" }),
  planActiveUntil: timestamp("plan_active_until", { withTimezone: true, mode: "date" }),
  planNotes: text("plan_notes"),
  /* the signed agreement that authorises the above markup */
  agreementSignedAt: timestamp("agreement_signed_at", { withTimezone: true, mode: "date" }),
  agreementVersion: text("agreement_version").default("v1"),
  isVerified: boolean("is_verified").notNull().default(false),
  /* self-serve signups land here as 'pending' and only appear on the
     storefront once an admin approves them */
  status: text("status", { enum: ["pending", "approved", "rejected"] })
    .notNull()
    .default("approved"),
  badge: text("badge"), // 'verified' | 'licensed'
  isOpen: boolean("is_open").notNull().default(true),
  deliveryFee: integer("delivery_fee").notNull().default(100),
  minOrder: integer("min_order").notNull().default(0),
  prepMinutes: integer("prep_minutes").notNull().default(15),
  rating: integer("rating").notNull().default(45), // 45 = 4.5
  reviewCount: integer("review_count").notNull().default(0),
  /* weekly operating hours as JSON: [{"day":"Monday","open":"8:00 AM","close":"8:00 PM","isClosed":false},...] */
  operatingHours: jsonb("operating_hours") .$type<{ day: string; open: string; close: string; isClosed: boolean }[]>()
    .notNull()
    .default([]),
  createdAt: createdAt(),
});

export const storeCategories = pgTable("store_categories", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id")
    .references(() => stores.id, { onDelete: "cascade" })
    .notNull(),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const products = pgTable("products", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id")
    .references(() => stores.id, { onDelete: "cascade" })
    .notNull(),
  categoryId: integer("category_id").references(() => storeCategories.id),
  name: text("name").notNull(),
  description: text("description"),
  /* online_price: what the customer pays on the platform. This is the only
     number the vendor enters. */
  price: integer("price").notNull(), // KES — online price
  /* base_price: what the vendor actually earns for this item. Derived from
     online_price and the store's markupPercent agreement. */
  basePrice: integer("base_price"),
  /* platform_fee: what KijijiMall earns on this item. online_price - base_price.
     Computed at order time and frozen into the order so a later markup change
     cannot retroactively alter a past sale. */
  platformFee: integer("platform_fee"),
  image: text("image"),
  stock: integer("stock").notNull().default(50),
  isActive: boolean("is_active").notNull().default(true),
  options: jsonb("options").$type<ProductOption[]>(),
  createdAt: createdAt(),
});

export const deals = pgTable("deals", {
  id: serial("id").primaryKey(),
  productId: integer("product_id")
    .references(() => products.id, { onDelete: "cascade" })
    .notNull(),
  storeId: integer("store_id")
    .references(() => stores.id, { onDelete: "cascade" })
    .notNull(),
  price: integer("price").notNull(),
  stockLimit: integer("stock_limit").notNull().default(10),
  sold: integer("sold").notNull().default(0),
  endsAt: timestamp("ends_at", { withTimezone: true, mode: "date" }).notNull(),
  isApproved: boolean("is_approved").notNull().default(true),
  isFeatured: boolean("is_featured").notNull().default(false),
});

export const riders = pgTable("riders", {
  id: serial("id").primaryKey(),
  /* the rider's login account; null for fleet entries added without an app
     login (admins can attach one later) */
  userId: integer("user_id").references(() => users.id),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  zoneId: integer("zone_id").references(() => zones.id).notNull(),
  isActive: boolean("is_active").notNull().default(true),
  jobsCount: integer("jobs_count").notNull().default(0),
  /* last shared live location (set when rider toggles "share location") */
  latitude: text("latitude"),
  longitude: text("longitude"),
  locationUpdatedAt: timestamp("location_updated_at", { withTimezone: true, mode: "date" }),
});

export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  orderNo: text("order_no").notNull().unique(),
  zoneId: integer("zone_id").references(() => zones.id).notNull(),
  storeId: integer("store_id").references(() => stores.id).notNull(),
  /* the signed-in customer, when there is one. Guest checkout keeps this null
     and falls back to customer_phone. */
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  flowType: text("flow_type").notNull().default("shop"),
  customerName: text("customer_name").notNull(),
  customerPhone: text("customer_phone").notNull(),
  address: text("address"),
  notes: text("notes"),
  /* customer-specified drop-off pin (apartment/building/landmark) */
  dropOffLat: text("drop_off_lat"),
  dropOffLng: text("drop_off_lng"),
  items: jsonb("items") .$type<OrderItem[]>()
    .notNull()
    .default([]),
  subtotal: integer("subtotal").notNull(),
  deliveryFee: integer("delivery_fee").notNull(),
  total: integer("total").notNull(),
  paymentMethod: text("payment_method").notNull().default("cod"),
  paymentStatus: text("payment_status").notNull().default("pending"),
  status: text("status", {
    enum: [
      "placed",
      "accepted",
      "preparing",
      "ready",
      "on_the_way",
      "delivered",
      "cancelled",
      "rejected",
    ],
  })
    .notNull()
    .default("placed"),
  deliveryOtp: text("delivery_otp").notNull(),
  deliveryOtpAttempts: integer("delivery_otp_attempts").notNull().default(0),
  deliveryOtpLockedAt: timestamp("delivery_otp_locked_at", { withTimezone: true, mode: "date" }),
  /* Random per-order secret embedded in the customer's tracking link. Order
     ids are sequential, so this is what stops anyone reading someone else's
     address, phone and delivery code by walking /order/1, /order/2, … */
  publicToken: text("public_token"),
  riderId: integer("rider_id").references(() => riders.id),
  /* the platform fee earned on this order, frozen at order time so a later
     markup change cannot retroactively alter a past sale. */
  platformFee: integer("platform_fee"),
  statusLog: jsonb("status_log") .$type<StatusEntry[]>()
    .notNull()
    .default([]),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
    .notNull()
    .$defaultFn(() => new Date()),
});

/* ---- vendor settlements ----

   The ledger of what each vendor owes KijijiMall. A row is created the moment
   an order reaches "delivered" — the rider confirmed delivery, the OTP was
   verified, and the customer received their goods. The vendor cannot edit
   this; it is generated from the order's frozen prices.

   The customer paid the vendor directly via M-Pesa (sub-till routing). This
   table tracks the platform fee the vendor owes *us*, not the customer
   payment. KijijiMall never holds customer money.
   */
/* ---------- vendor fee ledger ----------
   The platform's cut, per order. Under the direct-to-vendor model the
   customer's money goes to the vendor and the vendor owes this fee to the
   platform, so every row is evidence: which order, which plan and rate
   applied, what day it accrued, and whether it has been paid. */
export const vendorFeeLedger = pgTable("vendor_fee_ledger", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
  storeId: integer("store_id")
    .references(() => stores.id, { onDelete: "cascade" })
    .notNull(),
  /* the platform fee earned on this order, in KES */
  platformFee: integer("platform_fee").notNull().default(0),
  /* order_fee = fee on a sale; subscription = monthly plan; adjustment = manual */
  kind: text("kind", {
    enum: ["order_fee", "subscription", "adjustment", "refund"],
  })
    .notNull()
    .default("order_fee"),
  /* the plan and rate that produced this figure, frozen with it */
  plan: text("plan"),
  rate: numeric("rate", { precision: 6, scale: 3 }),
  /* what the customer paid, and what the vendor keeps */
  orderTotal: integer("order_total").notNull().default(0),
  baseAmount: integer("base_amount").notNull().default(0),
  status: text("status", { enum: ["accrued", "settled", "waived", "disputed"] })
    .notNull()
    .default("accrued"),
  /* the day the fee was earned — this is what the daily ledger reports on */
  accruedOn: date("accrued_on").notNull().default("current_date"),
  dueAt: timestamp("due_at", { withTimezone: true, mode: "date" }),
  paidAt: timestamp("paid_at", { withTimezone: true, mode: "date" }),
  reference: text("reference"),
  note: text("note"),
  createdBy: integer("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});

/* Money a vendor paid back to the platform against the fees they owe. */
export const vendorFeePayments = pgTable("vendor_fee_payments", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id")
    .references(() => stores.id, { onDelete: "cascade" })
    .notNull(),
  amount: integer("amount").notNull(),
  method: text("method", { enum: ["mpesa", "cash", "bank", "offset"] })
    .notNull()
    .default("mpesa"),
  reference: text("reference"),
  note: text("note"),
  receivedAt: timestamp("received_at", { withTimezone: true, mode: "date" })
    .notNull()
    .$defaultFn(() => new Date()),
  recordedBy: integer("recorded_by").references(() => users.id, { onDelete: "set null" }),
});

/* ---------- vendor agreement ----------
   A version of the document, and the record of each vendor accepting one.
   KICA s.83J: a contract is not invalid because it was made electronically.
   What makes it provable is this trail, not the signature. */
export const agreementVersions = pgTable("agreement_versions", {
  id: serial("id").primaryKey(),
  version: text("version").notNull().unique(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  feeSchedule: jsonb("fee_schedule").$type<Record<string, unknown>>().notNull().default({}),
  effectiveFrom: timestamp("effective_from", { withTimezone: true, mode: "date" })
    .notNull()
    .$defaultFn(() => new Date()),
  /* drafts are visible to admins but are not the version vendors accept */
  isDraft: boolean("is_draft").notNull().default(true),
  createdAt: createdAt(),
});

export const vendorAgreements = pgTable("vendor_agreements", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id")
    .references(() => stores.id, { onDelete: "cascade" })
    .notNull(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  versionId: integer("version_id")
    .references(() => agreementVersions.id)
    .notNull(),
  method: text("method", { enum: ["click_through", "otp", "witnessed"] })
    .notNull()
    .default("click_through"),
  typedName: text("typed_name"),
  /* sha256 of the exact text accepted, so the document cannot be edited
     afterwards without it showing */
  documentHash: text("document_hash").notNull(),
  acceptedAt: timestamp("accepted_at", { withTimezone: true, mode: "date" })
    .notNull()
    .$defaultFn(() => new Date()),
  acceptedIp: text("accepted_ip"),
  acceptedUserAgent: text("accepted_user_agent"),
  revokedAt: timestamp("revoked_at", { withTimezone: true, mode: "date" }),
  revokedReason: text("revoked_reason"),
});

export const consultations = pgTable("consultations", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id")
    .references(() => stores.id, { onDelete: "cascade" })
    .notNull(),
  userId: integer("user_id").references(() => users.id),
  ref: text("ref").notNull().unique(),
  /* "consult" (talk to the pharmacist) or "prescription" (upload a script) */
  kind: text("kind", { enum: ["consult", "prescription"] })
    .notNull()
    .default("consult"),
  customerName: text("customer_name").notNull(),
  customerPhone: text("customer_phone").notNull(),
  symptoms: text("symptoms"),
  /* a data-URL of the uploaded script, kept small so the demo stays local */
  prescriptionImage: text("prescription_image"),
  status: text("status", {
    enum: ["pending", "approved", "rejected", "dispensed"],
  })
    .notNull()
    .default("pending"),
  pharmacistNote: text("pharmacist_note"),
  /* what the pharmacist decided to dispense */
  items: jsonb("items") .$type<OrderItem[]>()
    .notNull()
    .default([]),
  orderId: integer("order_id").references(() => orders.id),
  createdAt: createdAt(),
});

export const listings = pgTable("listings", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  price: integer("price").notNull(),
  /* "item" (marketplace, farm produce, livestock) or "service" (fundi,
     salon, tutoring…). Services get their own homepage section and their
     cards read differently — a rate and a coverage area, not a price tag. */
  kind: text("kind", { enum: ["item", "service"] }).notNull().default("item"),
  category: text("category").notNull(),
  condition: text("condition").notNull().default("Used"),
  image: text("image"),
  /* services only: e.g. "From KSh 500/hr · Rafiki + 3km" */
  rateNote: text("rate_note"),
  zoneId: integer("zone_id").references(() => zones.id).notNull(),
  sellerName: text("seller_name").notNull(),
  sellerPhone: text("seller_phone").notNull(),
  /* the signed-in account that posted this listing; links "My posts" to
     the items the customer themselves listed */
  sellerUserId: integer("seller_user_id").references(() => users.id),
  isNegotiable: boolean("is_negotiable").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  isSold: boolean("is_sold").notNull().default(false),
  createdAt: createdAt(),
});

/* A marketplace item's extra photos: same shape as servicePhotos/housingPhotos
   so the listing detail page gets a proper carousel. */
export const listingPhotos = pgTable("listing_photos", {
  id: serial("id").primaryKey(),
  listingId: integer("listing_id")
    .references(() => listings.id, { onDelete: "cascade" })
    .notNull(),
  image: text("image").notNull(),
  caption: text("caption"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
});

/* A service provider's portfolio: photos of work they have actually done
   (braids, a finished pipe run, a pressed shirt). Kept in its own table rather
   than a JSON column so a vendor can add or retire one photo at a time. */
export const servicePhotos = pgTable("service_photos", {
  id: serial("id").primaryKey(),
  listingId: integer("listing_id")
    .references(() => listings.id, { onDelete: "cascade" })
    .notNull(),
  image: text("image").notNull(),
  caption: text("caption"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
});

export const housing = pgTable("housing", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  image: text("image"),
  rent: integer("rent").notNull(),
  deposit: integer("deposit").notNull(),
  bedrooms: integer("bedrooms").notNull().default(1),
  bathrooms: integer("bathrooms").notNull().default(1),
  amenities: jsonb("amenities") .$type<string[]>()
    .notNull()
    .default([]),
  address: text("address").notNull(),
  zoneId: integer("zone_id").references(() => zones.id).notNull(),
  landlordName: text("landlord_name").notNull(),
  landlordPhone: text("landlord_phone").notNull(),
  /* the signed-in landlord account that owns this listing; links the
     "My properties" account page to the listings the landlord posted */
  landlordUserId: integer("landlord_user_id").references(() => users.id),
  status: text("status", {
    enum: ["pending", "verified", "rejected"],
  })
    .notNull()
    .default("pending"),
  /* private magic-link token for the landlord's photo manager */
  manageToken: text("manage_token").unique(),
  createdAt: createdAt(),
});

/* A house's photo tour: outside, sitting room, bedrooms, kitchen, bathroom.
   Same shape as servicePhotos — one row per photo, so the landlord can add,
   caption, reorder or retire pictures without touching the listing itself. */
export const housingPhotos = pgTable("housing_photos", {
  id: serial("id").primaryKey(),
  housingId: integer("housing_id")
    .references(() => housing.id, { onDelete: "cascade" })
    .notNull(),
  image: text("image").notNull(),
  caption: text("caption"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
});

export const viewingRequests = pgTable("viewing_requests", {
  id: serial("id").primaryKey(),
  housingId: integer("housing_id")
    .references(() => housing.id, { onDelete: "cascade" })
    .notNull(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  preferredDate: text("preferred_date"),
  message: text("message"),
  status: text("status").notNull().default("new"),
  createdAt: createdAt(),
});

export const banners = pgTable("banners", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  subtitle: text("subtitle"),
  image: text("image").notNull(),
  ctaText: text("cta_text"),
  ctaLink: text("cta_link"),
  zoneId: integer("zone_id").references(() => zones.id),
  startsAt: timestamp("starts_at", { withTimezone: true, mode: "date" }),
  endsAt: timestamp("ends_at", { withTimezone: true, mode: "date" }),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  impressions: integer("impressions").notNull().default(0),
  clicks: integer("clicks").notNull().default(0),
});

export const settings = pgTable("settings", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  value: text("value").notNull(),
});

export const wishlists = pgTable("wishlists", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  items: jsonb("items").$type<unknown[]>().notNull().default([]),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const homepageSections = pgTable("homepage_sections", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  label: text("label").notNull(),
  isEnabled: boolean("is_enabled").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
});

/* Store gallery: additional photos beyond the cover image */
export const storePhotos = pgTable("store_photos", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id")
    .references(() => stores.id, { onDelete: "cascade" })
    .notNull(),
  image: text("image").notNull(),
  caption: text("caption"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
});

/* Customer reviews for stores */
export const storeReviews = pgTable("store_reviews", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id")
    .references(() => stores.id, { onDelete: "cascade" })
    .notNull(),
  customerName: text("customer_name").notNull(),
  customerPhone: text("customer_phone").notNull(),
  rating: integer("rating").notNull(), // 1-5, stored as integer (e.g., 45 = 4.5)
  comment: text("comment"),
  orderId: integer("order_id").references(() => orders.id),
  isVerified: boolean("is_verified").notNull().default(false), // verified purchase
  /* moderation — hidden reviews are excluded from public listings and from
     the store rating aggregate */
  isHidden: boolean("is_hidden").notNull().default(false),
  flagReason: text("flag_reason"),
  moderatedBy: integer("moderated_by").references(() => users.id, { onDelete: "set null" }),
  moderatedAt: timestamp("moderated_at", { withTimezone: true, mode: "date" }),
  createdAt: createdAt(),
});

/* Store announcements/promotions */
export const storeAnnouncements = pgTable("store_announcements", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id")
    .references(() => stores.id, { onDelete: "cascade" })
    .notNull(),
  title: text("title").notNull(),
  message: text("message").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  priority: integer("priority").notNull().default(0), // higher = more prominent
  createdAt: createdAt(),
  expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }),
});

/* Product detail page assets.
   - productPhotos: extra photos beyond the cover image so the detail page
     gets a proper carousel (same shape as housingPhotos/servicePhotos).
   - productReviews: verified-purchase reviews for a single product.
     Customer email/username are denormalised (like storeReviews) because
     reviews must still read correctly after the customer deletes their
     account. */
export const productPhotos = pgTable("product_photos", {
  id: serial("id").primaryKey(),
  productId: integer("product_id")
    .references(() => products.id, { onDelete: "cascade" })
    .notNull(),
  image: text("image").notNull(),
  caption: text("caption"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
});

export const productReviews = pgTable("product_reviews", {
  id: serial("id").primaryKey(),
  productId: integer("product_id")
    .references(() => products.id, { onDelete: "cascade" })
    .notNull(),
  storeId: integer("store_id")
    .references(() => stores.id, { onDelete: "cascade" })
    .notNull(),
  customerName: text("customer_name").notNull(),
  customerPhone: text("customer_phone").notNull(),
  /* rating 1-5, stored as integer (e.g., 45 = 4.5) like storeReviews */
  rating: integer("rating").notNull(),
  comment: text("comment"),
  orderId: integer("order_id").references(() => orders.id),
  isVerified: boolean("is_verified").notNull().default(false), // verified purchase
  isHidden: boolean("is_hidden").notNull().default(false),
  flagReason: text("flag_reason"),
  moderatedBy: integer("moderated_by").references(() => users.id, { onDelete: "set null" }),
  moderatedAt: timestamp("moderated_at", { withTimezone: true, mode: "date" }),
  createdAt: createdAt(),
});

/* Saved delivery addresses — one customer can keep several, one is the default.
   Checkout will let them pick one instead of typing free text. */
export const addresses = pgTable("addresses", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  label: text("label").notNull().default("Home"), // Home / Work / Other
  street: text("street").notNull(),
  zoneId: integer("zone_id").references(() => zones.id),
  lat: text("lat"),
  lng: text("lng"),
  notes: text("notes"),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: createdAt(),
});

/* In-app notifications — order updates, price drops, listing alerts.
   `userId` is the recipient. `link` is a relative URL to open on click.
   `isRead` drives the unread badge on the account drawer. */
export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  title: text("title").notNull(),
  body: text("body"),
  link: text("link"),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: createdAt(),
});

/* A shared snapshot of a wishlist: a friend (or anyone with the link) can
   open it to see the saved items, even without an account. */
export const wishlistShares = pgTable("wishlist_shares", {
  id: serial("id").primaryKey(),
  /* opaque, unguessable token that goes in /share/:token */
  token: text("token").notNull().unique(),
  ownerUserId: integer("owner_user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  /* frozen copy of the shared items at share time */
  items: jsonb("items").$type<unknown[]>().notNull().default([]),
  createdAt: createdAt(),
  expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }),
});

/* ---------- admin audit log ----------
   Append-only record of every admin mutation. Replaces the `settings.audit_log`
   JSON blob (capped at 500 entries, not queryable, lost entries on concurrent
   writes). */
export const adminAuditLog = pgTable("admin_audit_log", {
  id: serial("id").primaryKey(),
  actorId: integer("actor_id").references(() => users.id, { onDelete: "set null" }),
  actorName: text("actor_name").notNull(),
  action: text("action").notNull(),
  targetType: text("target_type").notNull(),
  targetId: integer("target_id"),
  meta: jsonb("meta").$type<Record<string, unknown>>().notNull().default({}),
  ip: text("ip"),
  userAgent: text("user_agent"),
  createdAt: createdAt(),
});

/* ---------- payment ledger ----------
   One row per payment attempt/confirmation for an order. Today the only
   writer is checkout (pending) and the vendor "mark paid" action (paid);
   the Daraja integration will append STK callbacks here. */
export const orderPayments = pgTable("order_payments", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .references(() => orders.id, { onDelete: "cascade" })
    .notNull(),
  provider: text("provider").notNull().default("mpesa"),
  method: text("method").notNull().default("stk"), // stk | manual | cash | card
  amount: integer("amount").notNull().default(0),
  status: text("status").notNull().default("pending"), // pending | paid | failed | refunded
  providerRef: text("provider_ref"),
  till: text("till"),
  /* where the customer was told to pay (the vendor's till or paybill) */
  payTo: text("pay_to"),
  /* the customer said "I have paid" and gave their M-Pesa code */
  claimedAt: timestamp("claimed_at", { withTimezone: true, mode: "date" }),
  /* unconfirmed | claimed | vendor_confirmed | disputed */
  verification: text("verification").notNull().default("unconfirmed"),
  confirmedBy: integer("confirmed_by").references(() => users.id, { onDelete: "set null" }),
  confirmedAt: timestamp("confirmed_at", { withTimezone: true, mode: "date" }),
  note: text("note"),
  rawPayload: jsonb("raw_payload").$type<Record<string, unknown> | null>(),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
    .notNull()
    .$defaultFn(() => new Date()),
});

/* ---------- payouts ----------
   Durable record of what the platform paid a vendor. Replaces the
   `payout_status:<storeId>` settings key. */
export const payouts = pgTable("payouts", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id")
    .references(() => stores.id, { onDelete: "cascade" })
    .notNull(),
  periodStart: date("period_start"),
  periodEnd: date("period_end"),
  amount: integer("amount").notNull().default(0),
  method: text("method").notNull().default("mpesa"),
  reference: text("reference"),
  status: text("status").notNull().default("pending"), // pending | paid | failed
  paidAt: timestamp("paid_at", { withTimezone: true, mode: "date" }),
  createdBy: integer("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});

/* ---------- COD settlements ----------
   Replaces the `settled_cod:<riderId>` settings key: every settlement is a
   row, so the debt history is auditable. */
export const codSettlements = pgTable("cod_settlements", {
  id: serial("id").primaryKey(),
  riderId: integer("rider_id")
    .references(() => riders.id, { onDelete: "cascade" })
    .notNull(),
  amount: integer("amount").notNull(),
  method: text("method").notNull().default("mpesa"),
  reference: text("reference"),
  settledAt: timestamp("settled_at", { withTimezone: true, mode: "date" })
    .notNull()
    .$defaultFn(() => new Date()),
  recordedBy: integer("recorded_by").references(() => users.id, { onDelete: "set null" }),
});

/* ---------- auth telemetry ----------
   Failed/successful login attempts. Backs throttling (shared across
   serverless instances) and the security event feed. */
export const authEvents = pgTable("auth_events", {
  id: serial("id").primaryKey(),
  identifier: text("identifier").notNull(),
  ip: text("ip"),
  success: boolean("success").notNull(),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});
