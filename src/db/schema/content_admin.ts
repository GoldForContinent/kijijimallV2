import { pgTable, serial, integer, text, boolean, jsonb, timestamp } from "drizzle-orm/pg-core";
import { createdAt } from "./shared";
import { stores, users, zones, products } from "./core";
import { orders } from "./commerce";
import { listings } from "./marketplace_housing";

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
  /* moderation â€” hidden reviews are excluded from public listings and from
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

/* Saved delivery addresses â€” one customer can keep several, one is the default.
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

/* In-app notifications â€” order updates, price drops, listing alerts.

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

export const authEvents = pgTable("auth_events", {
  id: serial("id").primaryKey(),
  identifier: text("identifier").notNull(),
  ip: text("ip"),
  success: boolean("success").notNull(),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});
