"use client";

import { useMemo, useState } from "react";
import { Flame, Store as StoreIcon } from "lucide-react";
import { Chip, EmptyState } from "@/components/ui";
import { discountPct } from "@/lib/utils";
import { ZoneEmptyState } from "@/components/zone/ZoneEmptyState";
import { DealCard, type DealItem } from "./DealCard";

type Sort = "featured" | "ending" | "savings";

export function DealsClient({ deals, zoneName }: { deals: DealItem[]; zoneName: string }) {
  const [sort, setSort] = useState<Sort>("featured");
  const [storeSlug, setStoreSlug] = useState("all");

  const stores = useMemo(() => {
    const map = new Map<string, string>();
    for (const d of deals) map.set(d.storeSlug, d.storeName);
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [deals]);

  const visible = useMemo(() => {
    let list = storeSlug === "all" ? [...deals] : deals.filter((d) => d.storeSlug === storeSlug);
    if (sort === "ending") {
      list.sort((a, b) => new Date(a.endsAt).getTime() - new Date(b.endsAt).getTime());
    } else if (sort === "savings") {
      list.sort(
        (a, b) => discountPct(b.originalPrice, b.price) - discountPct(a.originalPrice, a.price)
      );
    } else {
      list.sort((a, b) => {
        const featured = Number(b.featured) - Number(a.featured);
        if (featured !== 0) return featured;
        const discount = discountPct(b.originalPrice, b.price) - discountPct(a.originalPrice, a.price);
        if (discount !== 0) return discount;
        return new Date(a.endsAt).getTime() - new Date(b.endsAt).getTime();
      });
    }
    return list;
  }, [deals, sort, storeSlug]);

  if (deals.length === 0) {
    return (
      <ZoneEmptyState
        zoneName={zoneName}
        icon={<Flame className="h-6 w-6" />}
        title="No hot deals here yet"
        sub={`Traders in ${zoneName} haven't posted a limited-time offer. Check back soon or switch zones to see nearby deals.`}
      />
    );
  }

  return (
    <div>
      <div className="no-scrollbar -mx-4 mb-5 flex flex-col gap-2 overflow-x-auto px-4 md:flex-row md:items-center md:justify-between">
        <div className="flex gap-2">
          <Chip active={sort === "featured"} onClick={() => setSort("featured")}>
            Featured
          </Chip>
          <Chip active={sort === "ending"} onClick={() => setSort("ending")}>
            Ending soon
          </Chip>
          <Chip active={sort === "savings"} onClick={() => setSort("savings")}>
            Biggest savings
          </Chip>
        </div>
        <div className="flex gap-2">
          <Chip active={storeSlug === "all"} onClick={() => setStoreSlug("all")}>
            All stores
          </Chip>
          {stores.map(([slug, name]) => (
            <Chip key={slug} active={storeSlug === slug} onClick={() => setStoreSlug(slug)}>
              {name}
            </Chip>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={<StoreIcon className="h-6 w-6" />}
          title="No deals from this store"
          sub="Try another store or reset the filter to see everything live in your zone."
          action={
            <button
              type="button"
              onClick={() => setStoreSlug("all")}
              className="tap rounded-full border border-edge bg-surface px-4 py-2 text-xs font-bold"
            >
              Show all stores
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-3.5 md:grid-cols-3 xl:grid-cols-4">
          {visible.map((deal) => (
            <DealCard key={deal.id} deal={deal} showStore />
          ))}
        </div>
      )}
    </div>
  );
}
