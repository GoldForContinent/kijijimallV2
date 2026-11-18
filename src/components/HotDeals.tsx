"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, Flame } from "lucide-react";
import { discountPct } from "@/lib/utils";
import { DealCard, type DealItem } from "./deals/DealCard";

function score(deal: DealItem) {
  const discount = discountPct(deal.originalPrice, deal.price);
  const hoursLeft = Math.max(0, (new Date(deal.endsAt).getTime() - Date.now()) / 3_600_000);
  return (deal.featured ? 1000 : 0) + discount - Math.min(hoursLeft, 720) / 720;
}

/**
 * Homepage teaser: one standout deal per store, capped at three stores.
 * The full grid lives on /deals so the homepage stays short as stores grow.
 */
export function HotDeals({ deals, zoneName }: { deals: DealItem[]; zoneName: string }) {
  const top = useMemo(() => {
    const bestByStore = new Map<number, DealItem>();
    for (const deal of deals) {
      const current = bestByStore.get(deal.storeId);
      if (!current || score(deal) > score(current)) bestByStore.set(deal.storeId, deal);
    }
    return [...bestByStore.values()].sort((a, b) => score(b) - score(a)).slice(0, 3);
  }, [deals]);

  if (deals.length === 0) return null;

  return (
    <div className="relative overflow-hidden rounded-(--radius-xl) bg-ink px-5 py-7 text-white md:px-8 md:py-9">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(70% 100% at 0% 0%, color-mix(in srgb, var(--km-accent) 38%, transparent), transparent 55%), radial-gradient(60% 90% at 100% 100%, color-mix(in srgb, var(--km-accent) 16%, transparent), transparent 50%)",
        }}
      />

      <div className="relative">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow mb-2 flex items-center gap-1.5 text-white/70">
              <Flame className="h-3.5 w-3.5" style={{ color: "var(--km-accent)" }} />
              Ends soon · {deals.length} live
            </p>
            <h3 className="font-display text-2xl font-extrabold tracking-tight md:text-3xl">
              Hot deals in {zoneName}
            </h3>
          </div>
          <span className="rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white/65 ring-1 ring-inset ring-white/10">
            Limited stock · auto-expires
          </span>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          {top.map((deal) => (
            <DealCard key={deal.id} deal={deal} showStore />
          ))}
        </div>

        <Link
          href="/deals"
          className="tap mt-7 flex w-full items-center justify-center gap-2 rounded-full bg-white/10 py-3 text-sm font-extrabold text-white ring-1 ring-inset ring-white/15 transition hover:bg-white/15"
        >
          View all deals
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
