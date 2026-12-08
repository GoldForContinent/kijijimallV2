import { pgTable, serial, integer, text, boolean, jsonb, timestamp, numeric, uuid, type AnyPgColumn } from "drizzle-orm/pg-core";
import { createdAt, FLOW_TYPES, BUSINESS_GROUPS, type OrderItem, type ProductOption } from "./shared";
import { counties } from "./counties";

export const zones = pgTable("zones", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  /* A zone belongs to exactly one county. Stores, listings, housing, riders
     and orders all point at the zone; county is derived through this link. */
  countyId: integer("county_id").references(() => counties.id).notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: createdAt(),
});

export type Zone = typeof zones.$inferSelect;

/* The six order flows. This is the contract: a business type picks a flow,
   and the flow picks the dashboard and the storefront layout. A restaurant
   and a minimart never see the same console because they sit on different
   flows. */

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
  /* Supabase Auth identity. Null until the one-time migration links the account.
     When set, login/password changes are handled by Supabase Auth; when null,
     the legacy scrypt path still works so nobody is locked out mid-migration. */
  authUserId: uuid("auth_user_id").unique(),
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

/* One-time recovery codes for admin MFA. Codes are stored hashed and marked
   used, never in plain text. A code lets an admin who lost their authenticator
   remove MFA factors and sign in again, then re-enrol. */
export const mfaRecoveryCodes = pgTable("mfa_recovery_codes", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  codeHash: text("code_hash").notNull(),
  usedAt: timestamp("used_at", { withTimezone: true, mode: "date" }),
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
     and PataKaribu never holds customer money. */
  mpesaTill: text("mpesa_till"),
  /* vendor-directed checkout payment details. Customers send money straight
     to one of these destinations, so PataKaribu never holds order funds. */
  paymentProvider: text("payment_provider", { enum: ["till", "paybill", "bank"] })
    .notNull()
    .default("till"),
  paybillNumber: text("paybill_number"),
  paymentAccountNumber: text("payment_account_number"),
  paymentBankName: text("payment_bank_name"),
  paymentAccountName: text("payment_account_name"),
  paymentInstructions: text("payment_instructions"),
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
  /* Admin-controlled share of hot-deal homepage rotation traffic (0-100).
     100 = normal, 50 = slowed, 0 = effectively paused. Store directory and
     search are unaffected — this only biases the fair-deal shuffle. */
  dealWeight: integer("deal_weight").notNull().default(100),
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
  /* A section can sit inside an aisle: "Drinks" → "Wines", "Spirits".
     Null means a top-level aisle, so every existing row stays valid. The UI
     keeps the tree two levels deep for now. */
  parentId: integer("parent_id").references((): AnyPgColumn => storeCategories.id, {
    onDelete: "cascade",
  }),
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
  /* platform_fee: what PataKaribu earns on this item. online_price - base_price.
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

