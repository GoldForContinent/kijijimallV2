import Link from "next/link";
import { ArrowRight, Store as StoreIcon, Search } from "lucide-react";
import { db } from "@/db";
import { businessTypes, stores } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { GROUPS, isStoreFlow, DASHBOARD_LABEL, type BusinessGroup } from "@/lib/catalogue";
import { BizIcon } from "@/components/BizIcon";
import { Badge } from "@/components/ui";
import { PageHero } from "@/components/PageHero";
import { type FlowType } from "@/lib/utils";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "Everything you can buy, eat, book or rent",
  description:
    "Explore every business type on PataKaribu, from minimarts and meals to water refills, pharmacy, services, marketplace posts and houses.",
  path: "/catalogue",
});

const PALETTE = ["var(--km-ink)", "var(--km-accent)", "var(--km-primary)"];

function hrefFor(slug: string, flow: string): string {
  if (slug === "marketplace") return "/marketplace";
  if (flow === "housing") return "/housing";
  if (flow === "listing") return "/marketplace";
  return `/search?type=${slug}`;
}

export default async function CataloguePage() {
  const [types, storeRows] = await Promise.all([
    db
      .select()
      .from(businessTypes)
      .where(eq(businessTypes.isActive, true))
      .orderBy(asc(businessTypes.sortOrder)),
    db.select({ businessTypeId: stores.businessTypeId }).from(stores).where(eq(stores.status, "approved")),
  ]);

  const storeCount = storeRows.reduce<Record<number, number>>((acc, s) => {
    acc[s.businessTypeId] = (acc[s.businessTypeId] ?? 0) + 1;
    return acc;
  }, {});

  const grouped = GROUPS.map((g) => ({
    meta: g,
    items: types.filter((t) => t.group === g.key),
  })).filter((g) => g.items.length > 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <PageHero
        eyebrow={`${types.length} kinds of business`}
        icon={<StoreIcon className="h-3 w-3" />}
        title="Everything you can buy, eat, book or rent"
        sub="Each kind runs its own way of ordering. Groceries go in a cart, meals come off a menu, refills take seconds, and medicine always starts with a consultation."
      />

      {/* quick jump */}
      <div className="no-scrollbar -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1">
        {grouped.map(({ meta, items: list }) => (
          <Link
            key={meta.key}
            href={`#${meta.key}`}
            className="tap shrink-0 rounded-full border border-edge bg-surface px-4 py-2 text-xs font-bold text-body/75 transition hover:border-(--km-primary)/40 hover:text-body"
          >
            {meta.label}
            <span className="ml-1.5 text-quiet">{list.length}</span>
          </Link>
        ))}
      </div>

      <div className="mt-10 space-y-12">
        {grouped.map(({ meta, items: list }, gi) => (
          <section key={meta.key} id={meta.key} className="scroll-mt-28">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-edge pb-4">
              <div>
                <p className="eyebrow">{DASHBOARD_LABEL[list[0].flowType as FlowType]}</p>
                <h2 className="font-display mt-1 text-2xl font-extrabold tracking-tight">{meta.label}</h2>
                <p className="mt-1 max-w-2xl text-sm text-quiet">{meta.tagline}</p>
              </div>
              <Badge tone="neutral">{meta.vendorPitch}</Badge>
            </div>

            <div className="mt-5 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((t, i) => {
                const hue = PALETTE[(gi + i) % PALETTE.length];
                const count = storeCount[t.id] ?? 0;
                const openable = count > 0 || t.flowType === "listing" || t.flowType === "housing";
                return (
                  <Link
                    key={t.slug}
                    href={hrefFor(t.slug, t.flowType)}
                    className="card card-hover tap group flex items-start gap-3.5 p-4"
                  >
                    <span
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-(--radius-sm) transition group-hover:scale-105"
                      style={{
                        background: `color-mix(in srgb, ${hue} 12%, var(--km-surface))`,
                        color: `color-mix(in srgb, ${hue} 80%, var(--km-body))`,
                      }}
                    >
                      <BizIcon name={t.icon} className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-sm font-extrabold">{t.name}</span>
                        {isStoreFlow(t.flowType as FlowType) ? (
                          <Badge tone="brand">store</Badge>
                        ) : (
                          <Badge tone="neutral">listing</Badge>
                        )}
                      </span>
                      <span className="mt-1 block text-xs leading-relaxed text-quiet">{t.blurb}</span>
                      <span className="mt-2 flex items-center gap-1.5 text-[11px] font-bold text-quiet">
                        {count > 0 ? (
                          <>
                            <StoreIcon className="h-3 w-3" /> {count} {count === 1 ? "store" : "stores"}
                          </>
                        ) : openable ? (
                          <>
                            <Search className="h-3 w-3" /> Browse listings
                          </>
                        ) : (
                          <>
                            <Search className="h-3 w-3" /> No stores yet
                          </>
                        )}
                        <ArrowRight className="h-3 w-3 transition group-hover:translate-x-0.5" />
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {/* vendor call-to-action */}
      <div className="mt-14 overflow-hidden rounded-(--radius-xl) bg-ink p-6 text-white md:p-9">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="max-w-xl">
            <p className="eyebrow" style={{ color: "var(--km-accent)" }}>
              Run one of these?
            </p>
            <h2 className="font-display mt-1.5 text-2xl font-extrabold tracking-tight md:text-3xl">
              Join PataKaribu and get the dashboard built for your trade
            </h2>
            <p className="mt-2 text-sm text-white/65">
              A minimart gets a catalogue with stock toggles. A kitchen gets menu sections and prep time.
              A pharmacy gets consult and prescription tools. Pick your trade and the right console opens.
            </p>
          </div>
          <Link
            href="/signup"
            className="tap inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-sm font-extrabold text-white transition hover:brightness-110"
            style={{ background: "var(--km-accent)" }}
          >
            Register your business <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
