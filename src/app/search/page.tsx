import Link from "next/link";
import { Store as StoreIcon, SearchX, Tag, Home as HomeIcon, BadgeCheck, Star } from "lucide-react";
import { db } from "@/db";
import { stores, businessTypes, products, listings, housing, zones } from "@/db/schema";
import { and, asc, desc, eq, like, or } from "drizzle-orm";
import { StoreGrid, type StoreCard } from "@/components/StoreGrid";
import { Img } from "@/components/Img";
import { Button, EmptyState } from "@/components/ui";
import { PageHero } from "@/components/PageHero";
import { ksh, stars, timeAgo } from "@/lib/utils";
import { getActiveZone } from "@/lib/zone";
import { privatePageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = privatePageMetadata("Search PataKaribu");

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string }>;
}) {
  const { q, type } = await searchParams;
  const term = (q ?? "").trim();
  const zone = await getActiveZone();
  const zoneName = zone?.name ?? "Rafiki";
  const zoneId = zone?.id ?? 0;

  /* ---------- store browsing by type ---------- */
  if (type) {
    const rows = await db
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
      .where(and(eq(stores.zoneId, zoneId), eq(businessTypes.slug, type), eq(businessTypes.isActive, true), eq(stores.isVerified, true), eq(stores.status, "approved")))
      .$dynamic();

    const typeName =
      rows[0]?.typeName ??
      { minimart: "Minimarts", restaurant: "Restaurants", bakery: "Bakeries", water: "Water", pharmacy: "Pharmacy" }[type] ??
      type;

    return (
      <div className="mx-auto max-w-6xl px-4">
        <PageHero
          className="mt-5"
          eyebrow={zoneName}
          icon={<StoreIcon className="h-3 w-3" />}
          title={`${typeName}`}
          sub={`${rows.length} ${rows.length === 1 ? "store" : "stores"} · all PataKaribu-partnered`}
        />
        <div className="mt-6">
          <StoreGrid stores={rows as StoreCard[]} zoneName={zoneName} zoneSlug={zone?.slug ?? "rafiki"} />
        </div>
      </div>
    );
  }

  /* ---------- keyword search ---------- */
  if (!term) {
    return (
      <div className="mx-auto max-w-6xl px-4">
        <div className="mt-20 flex flex-col items-center gap-3 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full tint">
            <SearchX className="h-7 w-7" />
          </span>
          <h1 className="font-display text-2xl font-extrabold tracking-tight">Search your mtaani</h1>
          <p className="max-w-sm text-sm leading-relaxed text-quiet">
            Try &ldquo;samosa&rdquo;, &ldquo;cooking oil&rdquo;, &ldquo;bike&rdquo;, or a store name like
            &ldquo;Baraka&rdquo;.
          </p>
        </div>
      </div>
    );
  }

  const pattern = `%${term}%`;
  const [storeRows, productRows, listingRows, housingRows] = await Promise.all([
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
        zoneSlug: zones.slug,
      })
      .from(stores)
      .innerJoin(businessTypes, eq(stores.businessTypeId, businessTypes.id))
      .innerJoin(zones, eq(stores.zoneId, zones.id))
      .where(and(like(stores.name, pattern), eq(stores.zoneId, zoneId), eq(stores.isVerified, true), eq(stores.status, "approved")))
      .limit(8)
      .$dynamic(),
    db
      .select({
        name: products.name,
        price: products.price,
        image: products.image,
        storeSlug: stores.slug,
        storeName: stores.name,
      })
      .from(products)
      .innerJoin(stores, eq(products.storeId, stores.id))
      .where(and(eq(products.isActive, true), like(products.name, pattern), eq(stores.zoneId, zoneId), eq(stores.isVerified, true), eq(stores.status, "approved")))
      .limit(8)
      .$dynamic(),
    db
      .select()
      .from(listings)
      .where(and(eq(listings.isActive, true), eq(listings.isSold, false), like(listings.title, pattern), eq(listings.zoneId, zoneId)))
      .orderBy(desc(listings.createdAt))
      .limit(6)
      .$dynamic(),
    db
      .select()
      .from(housing)
      .where(and(eq(housing.status, "verified"), like(housing.title, pattern), eq(housing.zoneId, zoneId)))
      .limit(4)
      .$dynamic(),
  ]);

  const total = storeRows.length + productRows.length + listingRows.length + housingRows.length;

  return (
    <div className="mx-auto max-w-6xl px-4">
      <PageHero
        className="mt-5"
        eyebrow={zoneName}
        icon={<Tag className="h-3 w-3" />}
        title={`Results for “${term}”`}
        sub={`${total} ${total === 1 ? "match" : "matches"} across stores, products, the board and rentals`}
      />

      {total === 0 && (
        <EmptyState
          className="mt-10"
          icon={<SearchX className="h-6 w-6" />}
          title="No results. Try another word."
          sub="Check the spelling, or browse everything nearby instead."
          action={
            <Button href="/#stores" variant="ink">
              Browse all stores
            </Button>
          }
        />
      )}

      <div className="mt-8 space-y-10">
        {storeRows.length > 0 && (
          <section>
            <h2 className="font-display mb-3.5 text-lg font-extrabold">Stores</h2>
            <div className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
              {storeRows.map((s) => (
                <Link
                  key={s.id}
                  href={`/store/${s.slug}`}
                  className="card card-hover tap p-3.5"
                >
                  <p className="flex items-center gap-1.5 text-sm font-bold">
                    <StoreIcon className="h-4 w-4 shrink-0" style={{ color: "var(--km-primary)" }} />
                    <span className="truncate">{s.name}</span>
                  </p>
                  <p className="mt-1.5 flex items-center gap-1 text-xs text-quiet">
                    <Star className="h-3 w-3 shrink-0 fill-gold text-gold" /> {stars(s.rating)} · {s.typeName}
                    {s.isVerified && (
                      <BadgeCheck className="ml-1 h-3.5 w-3.5 shrink-0" style={{ color: "var(--km-primary)" }} />
                    )}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {productRows.length > 0 && (
          <section>
            <h2 className="font-display mb-3.5 text-lg font-extrabold">Products</h2>
            <div className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
              {productRows.map((p, i) => (
                <Link
                  key={i}
                  href={`/store/${p.storeSlug}`}
                  className="card card-hover tap flex items-center gap-3 p-2.5"
                >
                  <Img src={p.image} alt={p.name} className="h-14 w-14 shrink-0 rounded-(--radius-sm)" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">{p.name}</p>
                    <p className="truncate text-[11px] text-quiet">{p.storeName}</p>
                    <p className="price mt-0.5 text-sm font-extrabold">
                      {ksh(p.price)}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {listingRows.length > 0 && (
          <section>
            <h2 className="font-display mb-3.5 text-lg font-extrabold">Marketplace listings</h2>
            <div className="grid grid-cols-2 gap-3.5 md:grid-cols-3">
              {listingRows.map((l) => (
                <Link
                  key={l.id}
                  href="/marketplace"
                  className="card card-hover tap group overflow-hidden"
                >
                  <Img src={l.image} alt={l.title} className="h-28" zoom />
                  <div className="flex items-center justify-between gap-2 p-3.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">{l.title}</p>
                      <p className="text-[11px] text-quiet">{timeAgo(l.createdAt)}</p>
                    </div>
                    <span
                      className="price shrink-0 text-sm font-extrabold"
                    >
                      {ksh(l.price)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {housingRows.length > 0 && (
          <section>
            <h2 className="font-display mb-3.5 text-lg font-extrabold">Houses</h2>
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {housingRows.map((h) => (
                <Link
                  key={h.id}
                  href={`/housing/${h.id}`}
                  className="card card-hover tap flex items-center gap-3.5 p-3"
                >
                  <Img src={h.image} alt={h.title} className="h-16 w-24 shrink-0 rounded-(--radius-sm)" />
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 truncate text-sm font-bold">
                      {h.title} <BadgeCheck className="h-4 w-4 shrink-0" style={{ color: "var(--km-primary)" }} />
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-quiet">
                      <HomeIcon className="h-3.5 w-3.5 shrink-0" /> {h.address}
                    </p>
                    <p className="price mt-1 text-sm font-extrabold">
                      {ksh(h.rent)}
                      <span className="text-xs font-bold text-quiet">/mo</span>
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        <p className="flex items-start gap-1.5 text-xs text-quiet">
          <Tag className="mt-0.5 h-3 w-3 shrink-0" />
          Marketplace deals happen directly between neighbours. PataKaribu stays out of the transaction.
        </p>
      </div>
    </div>
  );
}
