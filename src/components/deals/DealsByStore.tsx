"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, Flame, Store as StoreIcon } from "lucide-react";
import { dealQuality } from "@/lib/deal-rotation";
import { ZoneEmptyState } from "@/components/zone/ZoneEmptyState";
import { DealCard, type DealItem } from "./DealCard";

const MAX_PER_STORE = 4;

export function DealsByStore({ deals, zoneName }: { deals: DealItem[]; zoneName: string }) {
  const groups = useMemo(() => {
    const byStore = new Map<string, { slug: string; name: string; items: DealItem[] }>();
    for (const deal of deals) {
      if (!byStore.has(deal.storeSlug)) {
        byStore.set(deal.storeSlug, { slug: deal.storeSlug, name: deal.storeName, items: [] });
      }
      byStore.get(deal.storeSlug)!.items.push(deal);
    }
    return [...byStore.values()]
      .map((group) => ({
        ...group,
        items: [...group.items].sort((a, b) => dealQuality(b) - dealQuality(a)),
      }))
      .sort((a, b) => dealQuality(b.items[0]) - dealQuality(a.items[0]));
  }, [deals]);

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
    <div className="space-y-10">
      {groups.map((group) => {
        const shown = group.items.slice(0, MAX_PER_STORE);
        const hidden = group.items.length - shown.length;
        return (
          <section key={group.slug} aria-label={`Hot deals at ${group.name}`}>
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-edge pb-3">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-ink"
                  style={{ background: "var(--km-accent)" }}
                >
                  {group.name.charAt(0)}
                </span>
                <div className="min-w-0">
                  <p className="eyebrow">Store hot deals</p>
                  <h2 className="font-display truncate text-xl font-extrabold tracking-tight md:text-2xl">
                    {group.name}
                  </h2>
                  <p className="mt-0.5 text-xs text-quiet">
                    {group.items.length} limited-time offer{group.items.length === 1 ? "" : "s"}
                  </p>
                </div>
              </div>
              <Link
                href={`/store/${group.slug}#hot-deals`}
                className="tap flex items-center gap-1.5 rounded-full border border-edge bg-surface px-4 py-2 text-xs font-bold transition hover:border-(--km-primary)/40 hover:text-body"
              >
                <StoreIcon className="h-3.5 w-3.5" />
                Shop more
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3.5 md:grid-cols-3 lg:grid-cols-4">
              {shown.map((deal) => (
                <DealCard key={deal.id} deal={deal} />
              ))}
            </div>

            {hidden > 0 && (
              <Link
                href={`/store/${group.slug}#hot-deals`}
                className="tap mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-quiet transition hover:text-body"
              >
                See {hidden} more deal{hidden === 1 ? "" : "s"} at {group.name}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </section>
        );
      })}
    </div>
  );
}
