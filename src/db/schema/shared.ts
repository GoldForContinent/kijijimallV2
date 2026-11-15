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

export const createdAt = () =>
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

export const FLOW_TYPES = [
  "shop", // catalogue â†’ cart â†’ checkout â†’ deliver
  "menu", // sections + options + prep time â†’ "preparing"
  "reorder", // one-tap repeat, delivery window
  "listing", // post â†’ enquiry â†’ deal direct (no cart)
  "housing", // list property â†’ viewing request â†’ verify
  "pharmacy", // consult / prescription / ticket â€” never a free cart
] as const;

export type FlowType = (typeof FLOW_TYPES)[number];

/* Business types are grouped by *intent* on the homepage and at signup, so a
   person picking their trade sees "Sell products / Serve food / â€¦" rather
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
