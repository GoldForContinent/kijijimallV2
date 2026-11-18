import { describe, expect, it } from "vitest";
import type { DealItem } from "@/components/deals/DealCard";
import { DEAL_ROTATION_MS, rotateHomepageDeals } from "@/lib/deal-rotation";

const NOW = 1_700_000_000_000;
const ENDS = "2099-01-01T00:00:00.000Z";

function deal(id: number, storeId: number, price = 100, featured = false, weight = 1): DealItem {
  return {
    id,
    productId: id,
    price,
    originalPrice: 200,
    name: `Deal ${id}`,
    stockLimit: 10,
    sold: 0,
    endsAt: ENDS,
    featured,
    weight,
    storeId,
    storeSlug: `store-${storeId}`,
    storeName: `Store ${storeId}`,
    minOrder: 1,
  };
}

describe("fair homepage deal rotation", () => {
  it("shows one standout deal from at most three distinct stores", () => {
    const deals = [
      deal(1, 1, 190, true),
      deal(2, 1, 100),
      deal(3, 2),
      deal(4, 3),
      deal(5, 4),
    ];

    const picked = rotateHomepageDeals(deals, "visitor-a", NOW);
    expect(picked.length).toBe(3);
    expect(new Set(picked.map((d) => d.storeId)).size).toBe(3);
    if (picked.some((d) => d.storeId === 1)) {
      expect(picked.find((d) => d.storeId === 1)?.id).toBe(1);
    }
  });

  it("gives different visitors different store mixes in the same window", () => {
    const deals = Array.from({ length: 12 }, (_, i) => deal(i + 1, i + 1));
    const mixes = new Set(
      Array.from({ length: 40 }, (_, i) =>
        rotateHomepageDeals(deals, `visitor-${i}`, NOW)
          .map((d) => d.storeId)
          .sort()
          .join(",")
      )
    );
    expect(mixes.size).toBeGreaterThan(3);
  });

  it("reshuffles when the 10-minute window changes", () => {
    const deals = Array.from({ length: 12 }, (_, i) => deal(i + 1, i + 1));
    const first = rotateHomepageDeals(deals, "same-visitor", NOW)
      .map((d) => d.storeId)
      .sort()
      .join(",");
    const later = Array.from({ length: 12 }, (_, i) =>
      rotateHomepageDeals(deals, "same-visitor", NOW + DEAL_ROTATION_MS * (i + 1))
        .map((d) => d.storeId)
        .sort()
        .join(",")
    ).find((mix) => mix !== first);

    expect(later).toBeTruthy();
  });

  it("slows an admin-paused store without hiding it entirely", () => {
    const deals = Array.from({ length: 6 }, (_, i) => deal(i + 1, i + 1, 100, false, i === 0 ? 0 : 1));
    const counts = new Map<number, number>();
    for (let i = 0; i < 1000; i++) {
      for (const d of rotateHomepageDeals(deals, `visitor-${i}`, NOW)) {
        counts.set(d.storeId, (counts.get(d.storeId) ?? 0) + 1);
      }
    }
    const normal = [2, 3, 4, 5, 6].map((id) => counts.get(id) ?? 0);
    expect(counts.get(1) ?? 0).toBeLessThan(Math.min(...normal) / 2);
  });
});
