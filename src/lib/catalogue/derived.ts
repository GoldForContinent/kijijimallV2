import type { BusinessGroup, CatalogueEntry, FlowType } from "./types";
import { GROUPS } from "./groups";
import { CATALOGUE } from "./entries";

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
