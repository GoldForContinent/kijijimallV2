/* ==========================================================================
   Platform fee rules — one source of truth.

   The markup/commission split used to be written twice: once in checkout
   (what the customer is charged) and once in the vendor dashboard (what the
   vendor is told they will earn). Two copies of a money rule is how a
   storefront ends up promising a vendor one number and charging another, so
   both now call this module — and the rules are unit tested.

   Money is whole KES (integers) everywhere; rounding happens once, here.
   ========================================================================== */

export type MonetizationPlan = "markup" | "commission" | "subscription" | "lead_fee" | "free";

export interface FeeTerms {
  plan?: MonetizationPlan | string | null;
  /** percentage taken on top of the vendor's price (markup plan) */
  markupPercent?: number | null;
  /** minimum fee per unit (markup plan) */
  markupFloorKes?: number | null;
  /** maximum fee per unit (markup plan) */
  markupCapKes?: number | null;
  /** percentage taken from the sale (commission / subscription plans) */
  commissionPercent?: number | null;
}

/** The platform's cut for one unit, in KES. */
export function feePerUnit(terms: FeeTerms, unitPrice: number): number {
  const plan = terms.plan ?? "markup";
  if (plan === "markup") {
    const raw = Math.round(unitPrice * ((terms.markupPercent ?? 5) / 100));
    const floored = Math.max(terms.markupFloorKes ?? 5, raw);
    return Math.min(terms.markupCapKes ?? 50, floored);
  }
  if (plan === "commission" || plan === "subscription") {
    return Math.round(unitPrice * ((terms.commissionPercent ?? 3) / 100));
  }
  return 0; // free / lead_fee
}

/**
 * Split one line into what the platform earns and what the vendor earns.
 *
 * `platformFee` is the fee for the whole line (fee per unit × quantity),
 * `basePrice` is the per-unit amount the vendor takes home. The fee is frozen
 * onto the order at checkout, so changing a store's plan later never rewrites
 * past sales.
 */
export function splitLine(
  terms: FeeTerms,
  unitPrice: number,
  qty: number
): { platformFee: number; basePrice: number } {
  const unitFee = feePerUnit(terms, unitPrice);
  const platformFee = unitFee * qty;
  return { platformFee, basePrice: unitPrice - unitFee };
}
