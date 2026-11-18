"use client";

import Link from "next/link";
import { ArrowRight, Flame } from "lucide-react";
import { DealCard, type DealItem } from "./deals/DealCard";

/**
 * Homepage teaser. The server hands us one standout deal from three different
 * stores, already chosen by the fair 10-minute rotation.
 */
export function HotDeals({ deals, zoneName }: { deals: DealItem[]; zoneName: string }) {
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
              Ends soon · rotating deals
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
          {deals.slice(0, 3).map((deal) => (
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
