import Link from "next/link";
import { Flame, Bike, BadgeCheck, Plus, ArrowRight, Sparkles, Home, MessageCircle, Wrench } from "lucide-react";
import { db } from "@/db";
import {
  zones,
  businessTypes,
  stores,
  deals,
  products,
  listings,
  servicePhotos,
  banners,
  housing,
  housingPhotos,
  homepageSections,
  orders,
} from "@/db/schema";
import { asc, desc, eq, gt, and, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getSettings } from "@/lib/settings";
import { getSessionUser } from "@/lib/session";
import { getActiveZone } from "@/lib/zone";
import { rotateHomepageDeals } from "@/lib/deal-rotation";
import { ZoneEmptyState } from "@/components/zone/ZoneEmptyState";
import { BannerCarousel } from "@/components/BannerCarousel";
import { BusinessTypes } from "@/components/BusinessTypes";
import { ServiceGrid, type ServiceCard } from "@/components/ServiceGrid";
import { HotDeals } from "@/components/HotDeals";
import { StoreGrid } from "@/components/StoreGrid";
import { OrderAgain, type PastOrder } from "@/components/OrderAgain";
import { SaveButton } from "@/components/wishlist/SaveButton";
import { HouseCard, type House } from "@/components/community/Community";
import { Img } from "@/components/Img";
import { Button, SectionHead, OverlayBadge } from "@/components/ui";
import { ksh, timeAgo } from "@/lib/utils";
import { GROUPS } from "@/lib/catalogue";
import { pageMetadata, SITE_NAME } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "Local shops, deals and services near you",
  description:
    "Discover verified stores, hot deals, marketplace finds, services and houses in your PataKaribu zone.",
  path: "/",
  brandFirst: true,
});

export default async function HomePage() {
  const zone = await getActiveZone();
  const zoneId = zone?.id ?? 0;

  const [
    settings,
    user,
    sections,
    bannerRows,
    typeRows,
    storeRows,
    dealRows,
    listingRows,
    serviceRows,
    servicePhotoRows,
    houseRows,
    housePhotoRows,
  ] = await Promise.all([
      getSettings(),
      getSessionUser(),
      db.select().from(homepageSections).orderBy(asc(homepageSections.sortOrder)).$dynamic(),
      db.select().from(banners).$dynamic(),
      db.select().from(businessTypes).where(eq(businessTypes.isActive, true)).orderBy(asc(businessTypes.sortOrder)).$dynamic(),
      db
        .select({
          id: stores.id,
          slug: stores.slug,
          name: stores.name,
          tagline: stores.tagline,
          cover: stores.cover,
          rating: stores.rating,
          reviewCount: stores.reviewCount,
          deliveryFee: stores.deliveryFee,
          prepMinutes: stores.prepMinutes,
          isOpen: stores.isOpen,
          isVerified: stores.isVerified,
          badge: stores.badge,
          typeSlug: businessTypes.slug,
          typeName: businessTypes.name,
          typeGroup: businessTypes.group,
          zoneSlug: zones.slug,
        })
        .from(stores)
        .innerJoin(businessTypes, eq(stores.businessTypeId, businessTypes.id))
        .innerJoin(zones, eq(stores.zoneId, zones.id))
        .where(and(eq(stores.isVerified, true), eq(stores.zoneId, zoneId)))
        .$dynamic(),
      db
        .select({
          id: deals.id,
          productId: products.id,
          name: products.name,
          image: products.image,
          originalPrice: products.price,
          price: deals.price,
          stockLimit: deals.stockLimit,
          sold: deals.sold,
          endsAt: deals.endsAt,
          featured: deals.isFeatured,
          weight: stores.dealWeight,
          storeId: stores.id,
          storeSlug: stores.slug,
          storeName: stores.name,
          minOrder: stores.minOrder,
        })
        .from(deals)
        .innerJoin(products, eq(deals.productId, products.id))
        .innerJoin(stores, eq(deals.storeId, stores.id))
        .where(and(eq(deals.isApproved, true), gt(deals.endsAt, new Date()), eq(stores.zoneId, zoneId)))
        .$dynamic(),
      db
        .select()
        .from(listings)
        .where(
          and(
            eq(listings.isActive, true),
            eq(listings.isSold, false),
            eq(listings.kind, "item"),
            eq(listings.zoneId, zoneId)
          )
        )
        .orderBy(desc(listings.createdAt))
        .limit(5)
        .$dynamic(),
      db
        .select()
        .from(listings)
        .where(
          and(
            eq(listings.isActive, true),
            eq(listings.isSold, false),
            eq(listings.kind, "service"),
            eq(listings.zoneId, zoneId)
          )
        )
        .orderBy(desc(listings.createdAt))
        .limit(6)
        .$dynamic(),
      db
        .select({ listingId: servicePhotos.listingId, count: sql<number>`count(*)` })
        .from(servicePhotos)
        .groupBy(servicePhotos.listingId),
      db
        .select()
        .from(housing)
        .where(and(eq(housing.status, "verified"), eq(housing.zoneId, zoneId)))
        .orderBy(desc(housing.createdAt))
        .limit(3)
        .$dynamic(),
      db
        .select({ housingId: housingPhotos.housingId, count: sql<number>`count(*)` })
        .from(housingPhotos)
        .groupBy(housingPhotos.housingId),
    ]);

  const zoneName = zone?.name ?? "Rafiki";

  const now = new Date();
  const bannerList = bannerRows
    .filter(
      (b) =>
        b.isActive &&
        (!b.zoneId || b.zoneId === zoneId) &&
        (!b.endsAt || b.endsAt > now) &&
        (!b.startsAt || b.startsAt <= now)
    )
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((b) => ({
      id: b.id,
      title: b.title,
      subtitle: b.subtitle ?? "",
      image: b.image,
      ctaText: b.ctaText ?? "",
      ctaLink: b.ctaLink ?? "/",
      zoneName,
    }));

  /* Service providers belong in the Services section, not the Stores row.
     Filter them out so the Stores section only shows shop/menu/reorder/pharmacy partners. */
  const shopStoreRows = storeRows.filter((s) => s.typeGroup !== "services");

  /* Group counts for the homepage's "What are you looking for?" row — the row
     shows the six flow groups, not all 40+ trades. */
  const groupCounts = GROUPS.map((g) => {
    const inGroup = typeRows.filter((t) => t.group === g.key);
    const slugs = new Set(inGroup.map((t) => t.slug));
    return {
      key: g.key,
      types: inGroup.length,
      stores: shopStoreRows.filter((s) => slugs.has(s.typeSlug)).length,
    };
  });

  const servicesForClient = serviceRows.map((s) => ({
    id: s.id,
    title: s.title,
    description: s.description,
    image: s.image,
    rateNote: s.rateNote,
    category: s.category,
    sellerName: s.sellerName,
    sellerPhone: s.sellerPhone,
    photoCount: servicePhotoRows.find((p) => p.listingId === s.id)?.count ?? 0,
    createdAt: s.createdAt,
  }));

  const visitorId = (await cookies()).get("km_visitor")?.value ?? "anon";
  const allDealsForClient = dealRows.map((d) => ({
    ...d,
    endsAt: d.endsAt.toISOString(),
    image: d.image ?? undefined,
    weight: Math.min(1, Math.max(0, (d.weight ?? 100) / 100)),
  }));
  /* Fair 10-minute rotation: one standout deal from three different stores,
     varied per visitor so every shop gets a turn without a fixed pecking order. */
  const dealsForClient = rotateHomepageDeals(allDealsForClient, visitorId);

  const housesForClient: House[] = houseRows.map((h) => ({
    id: h.id,
    title: h.title,
    description: h.description,
    image: h.image,
    rent: h.rent,
    deposit: h.deposit,
    bedrooms: h.bedrooms,
    bathrooms: h.bathrooms,
    amenities: h.amenities,
    address: h.address,
    landlordName: h.landlordName,
    landlordPhone: h.landlordPhone,
    isVerified: true,
    photoCount: housePhotoRows.find((p) => p.housingId === h.id)?.count ?? 0,
  }));

  let pastOrders: PastOrder[] = [];
  if (user && user.role === "rider") {
    redirect("/rider");
  }
  if (user && user.role === "customer") {
    const rows = await db
      .select({
        id: orders.id,
        orderNo: orders.orderNo,
        total: orders.total,
        status: orders.status,
        createdAt: orders.createdAt,
        items: orders.items,
        storeName: stores.name,
      })
      .from(orders)
      .innerJoin(stores, eq(orders.storeId, stores.id))
      .where(eq(orders.customerPhone, user.phone))
      .orderBy(desc(orders.createdAt))
      .limit(2);
    pastOrders = rows
      .filter((r) => r.status !== "cancelled" && r.status !== "rejected")
      .map((r) => ({
        id: r.id,
        orderNo: r.orderNo,
        total: r.total,
        status: r.status,
        createdAt: r.createdAt.toISOString(),
        storeName: r.storeName,
        items: r.items.map((it) => ({
          productId: it.productId,
          dealId: it.dealId,
          name: it.name,
          image: it.image,
          price: it.price,
          options: it.options,
          storeId: it.storeId,
          storeSlug: it.storeSlug,
          storeName: it.storeName,
        })),
      }));
  }

  const enabled = new Set(sections.filter((s) => s.isEnabled).map((s) => s.key));
  const has = (k: string) => enabled.has(k);

  const verifiedCount = storeRows.filter((s) => s.isVerified).length;

  return (
    <div className="mx-auto max-w-6xl px-4">
      {/* ---------- hero (compact on phones; the advert banner is the star) ---------- */}
      <section className="relative mt-4 overflow-hidden rounded-(--radius-xl) bg-ink px-4 py-3.5 text-white md:px-9 md:py-5">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(80% 140% at 0% 0%, color-mix(in srgb, var(--km-accent) 30%, transparent), transparent 58%), radial-gradient(70% 120% at 100% 100%, color-mix(in srgb, var(--km-primary) 22%, transparent), transparent 55%)",
          }}
        />
        <div className="relative flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-8">
          <div className="max-w-xl">
            <span className="hidden items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-white/80 ring-1 ring-inset ring-white/15 backdrop-blur-sm md:inline-flex">
              <Sparkles className="h-3 w-3" style={{ color: "var(--km-accent)" }} />
              Karibu {zoneName}
            </span>
            <h1 className="font-display mt-0 text-lg font-extrabold leading-[1.12] tracking-tight md:mt-2.5 md:text-[1.65rem]">
              {settings.tagline.toLowerCase().includes("patakaribu")
                ? settings.tagline
                : `${SITE_NAME}: ${settings.tagline}`}
            </h1>
            <p className="mt-1.5 hidden max-w-md text-[13px] leading-relaxed text-white/60 md:block md:text-sm">
              Verified shops, hot food and water, and neighbours selling nearby, all delivered across {zoneName}.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2 md:mt-3.5 md:flex md:flex-wrap">
              <Button
                href="#stores"
                variant="accent"
                className="w-full gap-1.5 px-3 py-2 text-xs md:w-auto md:gap-2 md:px-4.5 md:py-2.5 md:text-sm"
              >
                Browse stores <ArrowRight className="h-4 w-4" />
              </Button>
              <Button
                href="#deals"
                className="w-full gap-1.5 border border-white/20 bg-white/10 px-3 py-2 text-xs text-white backdrop-blur-sm hover:bg-white/20 md:w-auto md:gap-2 md:px-4.5 md:py-2.5 md:text-sm"
                variant="outline"
              >
                <Flame className="h-4 w-4" /> Hot deals
              </Button>
            </div>
          </div>

          {/* stat rail — reads as data, not decoration; hidden on phones */}
          <dl className="hidden shrink-0 grid-cols-3 gap-px overflow-hidden rounded-(--radius-md) bg-white/10 ring-1 ring-inset ring-white/15 md:grid md:w-auto">
            <Stat icon={<BadgeCheck className="h-4 w-4" />} value={verifiedCount} label="verified" />
            <Stat icon={<Flame className="h-4 w-4" />} value={dealRows.length} label="deals live" />
            <Stat icon={<Bike className="h-4 w-4" />} value="~30" label="min delivery" />
          </dl>
        </div>
      </section>

      <div className="mt-6 space-y-12 md:mt-7 md:space-y-16">
        {has("banners") && (
          <section aria-label="Weekly deals and announcements">
            <BannerCarousel banners={bannerList} zoneName={zoneName} />
          </section>
        )}

        {has("types") && (
          <section aria-label="Browse by business group">
            <SectionHead
              eyebrow="Start here"
              title="What are you looking for?"
              sub="Every kind of business orders its own way. Pick a group to see them all."
              action={
                <Button href="/catalogue" variant="outline" size="sm">
                  All business types <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              }
            />
            <div className="mt-5">
              <BusinessTypes groups={groupCounts} />
            </div>
          </section>
        )}

        {has("reorder") && user && pastOrders.length > 0 && (
          <section aria-label="Order again">
            <SectionHead eyebrow="Welcome back" title="Order again" sub="Your recent baskets, ready to reorder." />
            <div className="mt-5">
              <OrderAgain orders={pastOrders} />
            </div>
          </section>
        )}

        {has("deals") && (
          <section id="deals" className="scroll-mt-28" aria-label="Hot deals">
            <HotDeals deals={dealsForClient} zoneName={zoneName} />
            {dealsForClient.length === 0 && (
              <ZoneEmptyState
                zoneName={zoneName}
                icon={<Flame className="h-6 w-6" />}
                title="No hot deals here yet"
                sub={`Traders in ${zoneName} haven't posted a limited-time deal. New offers appear here as soon as they're approved.`}
              />
            )}
          </section>
        )}

        {has("stores") && (
          <section id="stores" className="scroll-mt-28" aria-label="Stores">
            <SectionHead
              eyebrow={`${shopStoreRows.length} partners`}
              title={`Stores in ${zoneName}`}
              sub="Verified, rated and ready to deliver to your gate."
            />
            <div className="mt-5">
              <StoreGrid
                stores={shopStoreRows}
                zoneName={zoneName}
                zoneSlug={zone?.slug ?? "rafiki"}
              />
            </div>
          </section>
        )}

        {has("services") && (
          <section id="services" className="scroll-mt-28" aria-label="Services near you">
            <SectionHead
              eyebrow="Book a pro"
              title="Services near you"
              sub="Fundis, salons, laundry, tutors and movers. Deal directly, no middleman."
              action={
                <Button href="/marketplace" variant="outline" size="sm">
                  <Plus className="h-3.5 w-3.5" /> Offer a service
                </Button>
              }
            />
            <div className="mt-5">
              {servicesForClient.length > 0 ? (
                <ServiceGrid services={servicesForClient} />
              ) : (
                <ZoneEmptyState
                  zoneName={zoneName}
                  icon={<Wrench className="h-6 w-6" />}
                  title="No service providers here yet"
                  sub={`Fundis, salons, tutors and movers in ${zoneName} will show up here once they join PataKaribu.`}
                  action={
                    <Button href="/marketplace" variant="outline" size="sm">
                      <Plus className="h-3.5 w-3.5" /> Offer a service
                    </Button>
                  }
                />
              )}
            </div>
          </section>
        )}

        {has("housing") && (
          <section id="housing" className="scroll-mt-28" aria-label="Vacant houses and apartments">
            <SectionHead
              eyebrow="Moving soon?"
              title="Vacant houses near you"
              sub="Every home is physically checked by PataKaribu before it goes live. No agent fees."
              action={
                <Button href="/housing" variant="outline" size="sm">
                  <Home className="h-3.5 w-3.5" /> See all houses
                </Button>
              }
            />
            <div className="mt-5">
              {housesForClient.length > 0 ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {housesForClient.map((h) => (
                    <HouseCard key={h.id} h={h} />
                  ))}
                </div>
              ) : (
                <ZoneEmptyState
                  zoneName={zoneName}
                  icon={<Home className="h-6 w-6" />}
                  title="No vacant homes listed here yet"
                  sub={`Verified rentals in ${zoneName} will appear here as landlords add them. You can still browse other zones in the meantime.`}
                  action={
                    <Button href="/housing" variant="outline" size="sm">
                      <Home className="h-3.5 w-3.5" /> Browse housing
                    </Button>
                  }
                />
              )}
            </div>
          </section>
        )}

        {has("community") && (
          <section id="community" className="scroll-mt-28" aria-label="Community board">
            <SectionHead
              eyebrow="Neighbours"
              title="Community board"
              sub="Deal directly, no middleman. PataKaribu stays out of it."
              action={
                <Button href="/marketplace" variant="outline" size="sm">
                  <Plus className="h-3.5 w-3.5" /> Post yours free
                </Button>
              }
            />

            {listingRows.length === 0 ? (
              <ZoneEmptyState
                zoneName={zoneName}
                icon={<MessageCircle className="h-6 w-6" />}
                title="The board is quiet here"
                sub={`Neighbours in ${zoneName} haven't posted items yet. Be the first to sell, give away or find something nearby.`}
                action={
                  <Button href="/marketplace" variant="outline" size="sm">
                    <Plus className="h-3.5 w-3.5" /> Post yours free
                  </Button>
                }
              />
            ) : (
              <>
                <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {listingRows.map((l) => (
                <div key={l.id} className="relative h-full">
                  <div className="absolute right-2 top-2 z-10">
                    <SaveButton
                      overlay
                      size="sm"
                      draft={{
                        kind: "listing",
                        id: l.id,
                        title: l.title,
                        image: l.image ?? undefined,
                        price: l.price,
                        subtitle: `${l.category} · Marketplace`,
                        sellerName: l.sellerName,
                        sellerPhone: l.sellerPhone,
                      }}
                    />
                  </div>
                  <Link
                    href="/marketplace"
                    className="card card-hover tap group flex h-full flex-col overflow-hidden"
                  >
                    <div className="relative">
                      <Img src={l.image} alt={l.title} className="h-44" zoom />
                      <div className="absolute left-2 top-2 flex flex-wrap items-center gap-2 pr-10">
                        <OverlayBadge tone="ink">
                          {l.category} · {l.condition}
                        </OverlayBadge>
                        {l.isNegotiable && <OverlayBadge tone="accent">Negotiable</OverlayBadge>}
                      </div>
                    </div>
                    <div className="flex flex-1 flex-col p-4">
                      <p className="truncate text-sm font-extrabold">{l.title}</p>
                      {l.description && <p className="mt-1 line-clamp-2 text-xs text-quiet">{l.description}</p>}
                      <div className="mt-2.5 flex items-baseline justify-between gap-2">
                        <span className="price font-display text-lg font-extrabold">
                          {ksh(l.price)}
                        </span>
                        <span className="truncate text-[11px] text-quiet">
                          {l.sellerName} · {timeAgo(l.createdAt)}
                        </span>
                      </div>
                      <div className="mt-auto flex items-center justify-between pt-4">
                        <span className="flex items-center gap-1 text-xs font-extrabold text-quiet">
                          <MessageCircle className="h-3.5 w-3.5" /> Deal direct
                        </span>
                        <span
                          className="flex items-center gap-1 text-xs font-extrabold"
                          style={{ color: "var(--km-accent)" }}
                        >
                          View details
                          <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                        </span>
                      </div>
                    </div>
                  </Link>
                </div>
              ))}
                </div>

                <Link
                  href="/marketplace"
                  className="tap mt-4 flex items-center justify-center gap-2 rounded-(--radius-lg) border border-dashed border-line2 p-5 text-sm font-bold text-quiet transition hover:border-(--km-primary)/50 hover:text-body"
                >
                  See everything on the board <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

function Stat({ icon, value, label }: { icon: React.ReactNode; value: React.ReactNode; label: string }) {
  return (
    <div className="flex min-w-[72px] flex-col gap-0.5 bg-ink/40 px-3 py-2.5 backdrop-blur-sm">
      <span className="text-white/45">{icon}</span>
      <dd className="font-display price text-base font-extrabold leading-none text-white">{value}</dd>
      <dt className="text-[10px] font-bold uppercase tracking-wider text-white/50">{label}</dt>
    </div>
  );
}
