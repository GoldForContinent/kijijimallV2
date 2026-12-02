import { Flame, Bike, BadgeCheck, Plus, ArrowRight, Sparkles, Home, MessageCircle, Wrench, Store as StoreIcon } from "lucide-react";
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
import { BusinessTypeBrowser } from "@/components/business/BusinessTypeBrowser";
import { ServiceGrid, type ServiceCard } from "@/components/ServiceGrid";
import { HotDeals } from "@/components/HotDeals";
import { StoreCard } from "@/components/store/StoreCard";
import { OrderAgain, type PastOrder } from "@/components/OrderAgain";
import { HouseCard, type House } from "@/components/community/Community";
import { MarketplaceListingCard } from "@/components/marketplace/MarketplaceListingCard";
import { Button, SectionHead } from "@/components/ui";
import { buildBusinessGroupCounts, getActiveBusinessTypes } from "@/lib/business-types";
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
      getActiveBusinessTypes(),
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
        .limit(12)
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

  /* Business types and their group counts both come from the same DB rows the
     Stores page uses, so an admin edit appears on both pages at once. */
  const groupCounts = buildBusinessGroupCounts(typeRows, shopStoreRows);
  const typeCounts = shopStoreRows.reduce<Record<string, number>>((acc, store) => {
    acc[store.typeSlug] = (acc[store.typeSlug] ?? 0) + 1;
    return acc;
  }, {});
  const trendingStores = [...shopStoreRows]
    .sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount)
    .slice(0, 4);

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

  /* Homepage top posts follow the marketplace's own trending rule: a live
     boost first, then saves, then newest. An expired boost never wins. */
  const topListingRows = [...listingRows]
    .sort((a, b) => {
      const aBoosted = a.boosted && Boolean(a.boostExpiresAt && a.boostExpiresAt > now) ? 1 : 0;
      const bBoosted = b.boosted && Boolean(b.boostExpiresAt && b.boostExpiresAt > now) ? 1 : 0;
      return bBoosted - aBoosted || b.likeCount - a.likeCount || b.createdAt.getTime() - a.createdAt.getTime();
    })
    .slice(0, 3);
  const topListingsForClient = topListingRows.map((l) => ({
    id: l.id,
    title: l.title,
    description: l.description,
    price: l.price,
    category: l.category,
    condition: l.condition,
    image: l.image,
    sellerName: l.sellerName,
    sellerPhone: l.sellerPhone,
    isNegotiable: l.isNegotiable,
    kind: "item" as const,
    boosted: l.boosted && Boolean(l.boostExpiresAt && l.boostExpiresAt > now),
    likeCount: l.likeCount,
    createdAt: l.createdAt.toISOString(),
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
                href="/stores"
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
          <section aria-label="Browse by business type">
            <SectionHead
              eyebrow="Start here"
              title="What are you looking for?"
              sub="Pick a group or a specific trade to see the stores that serve it."
              action={
                <Button href="/stores" variant="outline" size="sm">
                  Browse all stores <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              }
            />
            <div className="mt-5">
              <BusinessTypeBrowser
                types={typeRows}
                groups={groupCounts}
                counts={typeCounts}
                variant="home"
              />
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
          <section id="stores" className="scroll-mt-28" aria-label="Trending stores">
            <SectionHead
              eyebrow={`${shopStoreRows.length} partners`}
              title="Trending stores near you"
              sub="Verified, rated and ready to deliver to your gate."
              action={
                <Button href="/stores" variant="outline" size="sm">
                  All stores <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              }
            />
            <div className="mt-5">
              {trendingStores.length > 0 ? (
                <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                  {trendingStores.map((store) => (
                    <StoreCard key={store.id} store={store} />
                  ))}
                </div>
              ) : (
                <ZoneEmptyState
                  zoneName={zoneName}
                  icon={<StoreIcon className="h-6 w-6" />}
                  title="No stores here yet"
                  sub={`Traders in ${zoneName} will appear here as soon as they're verified.`}
                  action={
                    <Button href="/stores" variant="outline" size="sm">
                      Browse stores <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  }
                />
              )}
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
          <section id="community" className="scroll-mt-28" aria-label="Top marketplace posts">
            <SectionHead
              eyebrow="Neighbours"
              title="Top marketplace posts"
              sub="Boosted first, then most saved. Deal directly with the person posting."
              action={
                <Button href="/marketplace" variant="outline" size="sm">
                  <Plus className="h-3.5 w-3.5" /> Post yours free
                </Button>
              }
            />

            {topListingsForClient.length === 0 ? (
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
                  {topListingsForClient.map((listing) => (
                    <MarketplaceListingCard key={listing.id} listing={listing} />
                  ))}
                </div>

                <Button href="/marketplace" variant="outline" full className="mt-4 border-dashed">
                  See everything on the marketplace <ArrowRight className="h-4 w-4" />
                </Button>
              </>
            )}
          </section>
        )}
      </div>

      <section className="hero-grain relative mb-10 mt-12 overflow-hidden rounded-(--radius-xl) bg-ink px-5 py-6 text-white md:mb-16 md:mt-16 md:px-8 md:py-7">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(75% 140% at 0% 0%, color-mix(in srgb, var(--km-accent) 26%, transparent), transparent 60%), radial-gradient(65% 130% at 100% 100%, color-mix(in srgb, var(--km-primary) 22%, transparent), transparent 55%)",
          }}
        />
        <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-8">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-white/60">
              Your mtaani, your move
            </p>
            <h2 className="font-display mt-1 text-xl font-extrabold tracking-tight md:text-2xl">
              Got something to sell, or a shop to open?
            </h2>
            <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-white/65">
              Post an item free on the marketplace, or open a store and reach neighbours across your zone.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button href="/marketplace" variant="accent" size="sm">
              Post an item <ArrowRight className="h-3.5 w-3.5" />
            </Button>
            <Button
              href="/signup"
              variant="outline"
              size="sm"
              className="border-white/20 bg-white/10 text-white hover:bg-white/20"
            >
              Open a store
            </Button>
          </div>
        </div>
      </section>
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
