import {
  pgTable,
  serial,
  integer,
  text,
  boolean,
  jsonb,
  timestamp,
  index,
  uniqueIndex,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { createdAt } from "./shared";
import { stores, users, zones } from "./core";

/**
 * Admin-managed marketplace taxonomy. A category may have a parent, so the
 * admin can add any depth (Property › Houses for rent › Bedsitter) without a
 * code change. Slugs are globally unique to keep generated URLs predictable.
 */
export const marketplaceCategories = pgTable(
  "marketplace_categories",
  {
    id: serial("id").primaryKey(),
    parentId: integer("parent_id").references((): AnyPgColumn => marketplaceCategories.id, {
      onDelete: "set null",
    }),
    kind: text("kind", { enum: ["item", "service"] }).notNull().default("item"),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    description: text("description"),
    icon: text("icon"),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    attributes: jsonb("attributes").$type<string[]>().notNull().default([]),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    marketplaceCategoriesSlugIdx: uniqueIndex("marketplace_categories_slug_idx").on(t.slug),
    marketplaceCategoriesParentIdx: index("marketplace_categories_parent_idx").on(
      t.parentId,
      t.sortOrder,
    ),
    marketplaceCategoriesKindIdx: index("marketplace_categories_kind_idx").on(t.kind, t.isActive),
  }),
);

export const listings = pgTable("listings", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  price: integer("price").notNull(),
  /* "item" (marketplace, farm produce, livestock) or "service" (fundi,
     salon, tutoring…). Services get their own homepage section and their
     cards read differently — a rate and a coverage area, not a price tag. */
  kind: text("kind", { enum: ["item", "service"] }).notNull().default("item"),
  /* Legacy free-text label kept for old posts and quick display. New posts
     use categoryId so the admin-managed taxonomy drives browsing and filters. */
  category: text("category").notNull(),
  categoryId: integer("category_id").references(() => marketplaceCategories.id, {
    onDelete: "set null",
  }),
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
  /* Trending ranking: admin-controlled boost, denormalised wishlist count.
     A paid boost product can later set boostExpiresAt without a schema change. */
  boosted: boolean("boosted").notNull().default(false),
  boostExpiresAt: timestamp("boost_expires_at", { withTimezone: true }),
  likeCount: integer("like_count").notNull().default(0),
  viewCount: integer("view_count").notNull().default(0),
  /* Category-specific fields defined in the admin panel, e.g. Brand/Storage. */
  attributes: jsonb("attributes").$type<Record<string, string>>().notNull().default({}),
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
  /* monthly rent for a long-term home; short stays price by the night */
  listingType: text("listing_type", { enum: ["rent", "stay"] })
    .notNull()
    .default("rent"),
  rent: integer("rent").notNull(),
  /* short-stay pricing. Null on a monthly rental. */
  nightlyRate: integer("nightly_rate"),
  minNights: integer("min_nights").notNull().default(1),
  cleaningFee: integer("cleaning_fee").notNull().default(0),
  maxGuests: integer("max_guests"),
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
  /* owner-controlled visibility: pause a let property without deleting it */
  isActive: boolean("is_active").notNull().default(true),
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
  /* a viewing for a monthly rental, or a stay request for a short let */
  kind: text("kind", { enum: ["viewing", "booking"] }).notNull().default("viewing"),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  preferredDate: text("preferred_date"),
  /* short-stay request dates, kept as plain ISO dates */
  checkIn: text("check_in"),
  checkOut: text("check_out"),
  guests: integer("guests"),
  message: text("message"),
  status: text("status").notNull().default("new"),
  createdAt: createdAt(),
});

