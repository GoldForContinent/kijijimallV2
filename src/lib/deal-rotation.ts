import { discountPct } from "@/lib/utils";
import type { DealItem } from "@/components/deals/DealCard";

/** How long one fair-rotation window lasts. */
export const DEAL_ROTATION_MS = 10 * 60 * 1000;

function hash32(value: string) {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Featured first, then biggest discount, then soonest expiry. */
export function dealQuality(deal: DealItem) {
  const hoursLeft = Math.max(0, (new Date(deal.endsAt).getTime() - Date.now()) / 3_600_000);
  return (
    (deal.featured ? 1000 : 0) +
    discountPct(deal.originalPrice, deal.price) -
    Math.min(hoursLeft, 720) / 720
  );
}

/**
 * Deterministic weighted shuffle for the homepage teaser.
 *
 * The bucket changes every 10 minutes and the visitor id makes each shopper's
 * selection different. Within a store we still show its best offer, and an
 * admin-lowered `weight` makes that store appear less often without hiding it
 * entirely (0 becomes 5% instead of a hard ban).
 */
export function rotateHomepageDeals(deals: DealItem[], visitorId: string, now = Date.now()) {
  if (deals.length === 0) return [] as DealItem[];

  const bucket = Math.floor(now / DEAL_ROTATION_MS);
  const bestByStore = new Map<number, DealItem>();

  for (const deal of deals) {
    const current = bestByStore.get(deal.storeId);
    if (!current || dealQuality(deal) > dealQuality(current)) bestByStore.set(deal.storeId, deal);
  }

  return [...bestByStore.values()]
    .map((deal) => {
      const u = hash32(`${bucket}:${visitorId}:${deal.storeId}`) / 0xffffffff || 0.0001;
      const weight = Math.max(0.05, Math.min(1, deal.weight));
      return { deal, key: -Math.log(u) * weight };
    })
    .sort((a, b) => b.key - a.key)
    .slice(0, 3)
    .map(({ deal }) => deal)
    .sort((a, b) => dealQuality(b) - dealQuality(a));
}
