import { pgTable, serial, integer, text, boolean, jsonb, timestamp, date, numeric } from "drizzle-orm/pg-core";
import { createdAt, type OrderItem, type StatusEntry } from "./shared";
import { zones, stores, users, riders } from "./core";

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
  /* the M-Pesa code or bank reference the customer entered at checkout */
  paymentReference: text("payment_reference"),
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

   The ledger of what each vendor owes PataKaribu. A row is created the moment
   an order reaches "delivered" — the rider confirmed delivery, the OTP was
   verified, and the customer received their goods. The vendor cannot edit
   this; it is generated from the order's frozen prices.

   The customer paid the vendor directly via M-Pesa (sub-till routing). This
   table tracks the platform fee the vendor owes *us*, not the customer
   payment. PataKaribu never holds customer money.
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
