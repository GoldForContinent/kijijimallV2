import { pgTable, serial, integer, text, boolean, jsonb, timestamp } from "drizzle-orm/pg-core";
import { createdAt } from "./shared";
import { stores, users, zones } from "./core";

export const listings = pgTable("listings", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  price: integer("price").notNull(),
  /* "item" (marketplace, farm produce, livestock) or "service" (fundi,
     salon, tutoringâ€¦). Services get their own homepage section and their
     cards read differently â€” a rate and a coverage area, not a price tag. */
  kind: text("kind", { enum: ["item", "service"] }).notNull().default("item"),
  category: text("category").notNull(),
  condition: text("condition").notNull().default("Used"),
  image: text("image"),
  /* services only: e.g. "From KSh 500/hr Â· Rafiki + 3km" */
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
   Same shape as servicePhotos â€” one row per photo, so the landlord can add,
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

