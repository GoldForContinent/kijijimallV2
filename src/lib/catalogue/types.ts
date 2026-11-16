import type { BusinessGroup, FlowType } from "@/db/schema";

export type { BusinessGroup, FlowType };

/* ==========================================================================
   The business catalogue â€” one source of truth.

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
  /** shown on the signup picker â€” states the consequence of the choice */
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
