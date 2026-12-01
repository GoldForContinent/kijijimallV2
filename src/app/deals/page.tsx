import type { Metadata } from "next";
import { Flame, Timer } from "lucide-react";
import { getActiveDeals } from "@/lib/deals";
import { Countdown } from "@/components/deals/DealCard";
import { DealsByStore } from "@/components/deals/DealsByStore";
import { getActiveZone } from "@/lib/zone";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const zone = await getActiveZone();
  const zoneName = zone?.name ?? "Rafiki";
  return pageMetadata({
    title: `Hot deals in ${zoneName}`,
    description: `See live discounts from verified shops in ${zoneName}, grouped by store, with stock and timers shown before you buy.`,
    path: "/deals",
  });
}

export default async function DealsPage() {
  const { deals, zoneName } = await getActiveDeals();
  const soonest = deals.reduce<typeof deals[number] | null>((best, d) => {
    if (!best) return d;
    return new Date(d.endsAt).getTime() < new Date(best.endsAt).getTime() ? d : best;
  }, null);

  return (
    <main className="mx-auto max-w-6xl px-4 pb-28 pt-5 md:pb-16 md:pt-8">
      <section className="relative overflow-hidden rounded-(--radius-xl) bg-ink px-5 py-8 text-white md:px-8 md:py-10">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(65% 110% at 0% 0%, color-mix(in srgb, var(--km-accent) 42%, transparent), transparent 55%), radial-gradient(60% 90% at 100% 100%, color-mix(in srgb, var(--km-primary) 42%, transparent), transparent 52%)",
          }}
        />
        <div aria-hidden className="hero-grain pointer-events-none absolute inset-0" />
        <div className="relative">
          <p className="eyebrow mb-2 flex items-center gap-1.5 text-white/70">
            <Flame className="h-3.5 w-3.5" style={{ color: "var(--km-accent)" }} />
            Live in {zoneName}
          </p>
          <h1 className="font-display max-w-2xl text-3xl font-extrabold leading-tight tracking-tight md:text-5xl">
            Hot deals, before they&rsquo;re gone.
          </h1>
          <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-white/65 md:text-base">
            Limited-time prices from verified shops in your area. Stock is real, timers are live, and
            every offer expires on its own.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <span className="rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white/80 ring-1 ring-inset ring-white/15">
              {deals.length} live offer{deals.length === 1 ? "" : "s"}
            </span>
            {soonest && (
              <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white/80 ring-1 ring-inset ring-white/15">
                <Timer className="h-3.5 w-3.5" style={{ color: "var(--km-accent)" }} />
                Soonest ends in <Countdown endsAt={soonest.endsAt} />
              </span>
            )}
          </div>
        </div>
      </section>

      <div className="mt-7">
        <DealsByStore deals={deals} zoneName={zoneName} />
      </div>
    </main>
  );
}
