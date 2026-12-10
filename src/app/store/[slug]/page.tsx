import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BadgeCheck, Bike, Clock, Flame, Phone, MessageCircle, Star, ShieldCheck } from "lucide-react";
import { db } from "@/db";
import {
  stores,
  businessTypes,
  zones,
  storeCategories,
  products,
  deals,
  orders,
  storeAnnouncements,
} from "@/db/schema";
import { and, asc, desc, eq, gt } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";
import { isPharmacyOtc, isStoreFlow } from "@/lib/catalogue";
import { Img } from "@/components/Img";
import { ksh, stars } from "@/lib/utils";
import { Badge } from "@/components/ui";
import { ShopFlow } from "@/components/store/ShopFlow";
import { MenuFlow } from "@/components/store/MenuFlow";
import { ReorderFlow } from "@/components/store/ReorderFlow";
import { PharmacyFlow } from "@/components/store/PharmacyFlow";
import { StoreReviews } from "@/components/store/StoreReviews";
import { StoreAnnouncements } from "@/components/store/StoreAnnouncements";
import { PopularItems } from "@/components/store/PopularItems";
import { OperatingHours } from "@/components/store/OperatingHours";
import { SimilarStores } from "@/components/store/SimilarStores";
import { DealCard, type DealItem } from "@/components/deals/DealCard";
import { dealQuality } from "@/lib/deal-rotation";
import { absoluteImageUrl, breadcrumbJsonLd, pageMetadata, privatePageMetadata, siteUrl } from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";
import type { ProductOption } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [row] = await db
    .select({
      name: stores.name,
      description: stores.description,
      zoneName: zones.name,
    })
    .from(stores)
    .innerJoin(zones, eq(stores.zoneId, zones.id))
    .where(eq(stores.slug, slug))
    .limit(1)
    .$dynamic();

  if (!row) return privatePageMetadata("Store not found");

  return pageMetadata({
    title: `${row.name} · ${row.zoneName ?? "Kenya"}`,
    description:
      row.description?.trim() ||
      `${row.name} on PataKaribu. Browse products, deals and local delivery in ${row.zoneName ?? "your area"}.`,
    path: `/store/${encodeURIComponent(slug)}`,
  });
}

interface DealInfo {
  id: number;
  price: number;
  stockLimit: number;
  sold: number;
}

export default async function StorePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [store] = await db
    .select()
    .from(stores)
    .where(eq(stores.slug, slug))
    .$dynamic();
  if (!store) notFound();
  const phone = store.phone ?? "";

  const [bt, zone, categories, productRows, dealRows, user, orderRows, announcementRows, similarStoreRows] = await Promise.all([
    db.select().from(businessTypes).where(eq(businessTypes.id, store.businessTypeId)),
    db.select().from(zones).where(eq(zones.id, store.zoneId)),
    db.select().from(storeCategories).where(eq(storeCategories.storeId, store.id)).orderBy(asc(storeCategories.sortOrder)),
    db.select().from(products).where(and(eq(products.storeId, store.id), eq(products.isActive, true))).orderBy(asc(products.price)),
    db
      .select()
      .from(deals)
      .where(and(eq(deals.storeId, store.id), eq(deals.isApproved, true), gt(deals.endsAt, new Date())))
      .$dynamic(),
    getSessionUser(),
    db
      .select()
      .from(orders)
      .where(eq(orders.storeId, store.id))
      .$dynamic(),
    db.select().from(storeAnnouncements).where(and(eq(storeAnnouncements.storeId, store.id), eq(storeAnnouncements.isActive, true))).orderBy(desc(storeAnnouncements.priority)).limit(3),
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
        isOpen: stores.isOpen,
        isVerified: stores.isVerified,
        typeName: businessTypes.name,
      })
      .from(stores)
      .innerJoin(businessTypes, eq(stores.businessTypeId, businessTypes.id))
      .where(and(eq(stores.zoneId, store.zoneId), eq(stores.isVerified, true), eq(stores.status, "approved")))
      .limit(6)
      .$dynamic(),
  ]);

  const dealByProduct = new Map<number, DealInfo>();
  const storeDeals: DealItem[] = [];
  for (const d of dealRows) {
    const p = productRows.find((x) => x.id === d.productId);
    if (!p || d.stockLimit - d.sold <= 0) continue;
    dealByProduct.set(d.productId, { id: d.id, price: d.price, stockLimit: d.stockLimit, sold: d.sold });
    storeDeals.push({
      id: d.id,
      productId: p.id,
      price: d.price,
      originalPrice: p.price,
      name: p.name,
      image: p.image ?? undefined,
      stockLimit: d.stockLimit,
      sold: d.sold,
      endsAt: d.endsAt.toISOString(),
      featured: d.isFeatured,
      weight: Math.min(1, Math.max(0, (store.dealWeight ?? 100) / 100)),
      storeId: store.id,
      storeSlug: store.slug,
      storeName: store.name,
      minOrder: store.minOrder ?? 1,
    });
  }
  storeDeals.sort((a, b) => dealQuality(b) - dealQuality(a));

  let lastOrder: { orderNo: string; total: number; items: Array<{ productId: number; name: string; image?: string; price: number; qty: number }> } | null = null;
  if (bt[0]?.flowType === "reorder" && user) {
    const rows = await db
      .select({ items: orders.items, orderNo: orders.orderNo, total: orders.total })
      .from(orders)
      .where(and(eq(orders.storeId, store.id), eq(orders.customerPhone, user.phone), eq(orders.status, "delivered")))
      .orderBy(desc(orders.createdAt))
      .limit(1);
    if (rows[0]) {
      lastOrder = {
        orderNo: rows[0].orderNo,
        total: rows[0].total,
        items: rows[0].items.map((i) => ({
          productId: i.productId,
          name: i.name,
          image: i.image,
          price: i.price,
          qty: i.qty,
        })),
      };
    }
  }

  const storeData = {
    id: store.id,
    slug: store.slug,
    name: store.name,
    tagline: store.tagline ?? "",
    description: store.description ?? "",
    cover: store.cover ?? undefined,
    phone: store.phone ?? "",
    isVerified: store.isVerified,
    badge: store.badge ?? undefined,
    isOpen: store.isOpen,
    deliveryFee: store.deliveryFee,
    minOrder: store.minOrder,
    prepMinutes: store.prepMinutes,
    rating: store.rating,
    reviewCount: store.reviewCount,
    flowType: bt[0]?.flowType ?? "shop",
    zoneName: zone[0]?.name ?? "",
  };

  const storeStructuredData = {
    "@context": "https://schema.org",
    "@type": "Store",
    name: store.name,
    description: store.description ?? store.tagline ?? undefined,
    image: absoluteImageUrl(store.cover),
    telephone: store.phone ?? undefined,
    url: siteUrl(`/store/${encodeURIComponent(store.slug)}`),
    address: {
      "@type": "PostalAddress",
      addressLocality: zone[0]?.name ?? undefined,
      addressCountry: "KE",
    },
    ...(store.reviewCount > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: store.rating / 10,
            reviewCount: store.reviewCount,
          },
        }
      : {}),
  };
  const storeBreadcrumb = breadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Stores", path: "/stores" },
    { name: store.name, path: `/store/${encodeURIComponent(store.slug)}` },
  ]);

  const catList = categories.map((c) => ({
    id: c.id,
    name: c.name,
    parentId: c.parentId ?? null,
  }));
  const catNameOf = new Map(catList.map((c) => [c.id, c.name]));

  /* A pharmacy never ships its prescription lines to the browser. Only the
     over-the-counter shelf is rendered; the rest exist only as a count, and
     they reach a customer only after a pharmacist has approved them. */
  const isPharmacy = storeData.flowType === "pharmacy";
  const visibleRows = isPharmacy
    ? productRows.filter((p) => isPharmacyOtc(p.categoryId ? (catNameOf.get(p.categoryId) ?? "") : ""))
    : productRows;
  const restrictedCount = productRows.length - visibleRows.length;

  const productList = visibleRows.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description ?? undefined,
    price: p.price,
    image: p.image ?? undefined,
    stock: p.stock,
    categoryId: p.categoryId ?? undefined,
    options: (p.options as ProductOption[] | null) ?? undefined,
    deal: dealByProduct.get(p.id) ?? undefined,
  }));

  // Prepare data for new components
  const announcements = announcementRows.map((a: any) => ({
    id: a.id,
    title: a.title,
    message: a.message,
    priority: a.priority,
    createdAt: a.createdAt.toISOString(),
  }));

  // Calculate popular items based on actual sales from orders
  const popularItemsMap = new Map<number, number>();
  orderRows.forEach((order: any) => {
    if (order.items) {
      order.items.forEach((item: any) => {
        const current = popularItemsMap.get(item.productId) || 0;
        popularItemsMap.set(item.productId, current + item.qty);
      });
    }
  });

  const popularItems = visibleRows
    .map((p: any) => ({
      id: p.id,
      name: p.name,
      price: (p as any).deal ? (dealByProduct.get(p.id)?.price ?? p.price) : p.price,
      image: p.image,
      storeSlug: store.slug,
      salesCount: popularItemsMap.get(p.id) || 0,
    }))
    .filter((p) => p.salesCount > 0)
    .sort((a, b) => b.salesCount - a.salesCount)
    .slice(0, 6);

  // Use operating hours from DB or fallback to defaults
  const operatingHours = store.operatingHours && store.operatingHours.length > 0
    ? store.operatingHours
    : [
        { day: "Monday", open: "8:00 AM", close: "8:00 PM", isClosed: false },
        { day: "Tuesday", open: "8:00 AM", close: "8:00 PM", isClosed: false },
        { day: "Wednesday", open: "8:00 AM", close: "8:00 PM", isClosed: false },
        { day: "Thursday", open: "8:00 AM", close: "8:00 PM", isClosed: false },
        { day: "Friday", open: "8:00 AM", close: "9:00 PM", isClosed: false },
        { day: "Saturday", open: "9:00 AM", close: "9:00 PM", isClosed: false },
        { day: "Sunday", open: "10:00 AM", close: "6:00 PM", isClosed: false },
      ];

  // Only show these features for store flows (not reorder)
  const showStoreFeatures = isStoreFlow(storeData.flowType);

  // Generate section navigation for shop/menu flows
  const sections = showStoreFeatures && storeData.flowType !== "reorder"
    ? catList.filter((c) => !c.parentId).map((c) => ({ id: `category-${c.id}`, name: c.name }))
    : [];

  return (
    <>
      <JsonLd value={[storeStructuredData, storeBreadcrumb]} />
      <div className="mx-auto max-w-6xl px-4">
      <Link
        href="/"
        className="mt-6 inline-flex items-center gap-1.5 text-sm font-bold text-quiet transition hover:text-body"
      >
        <ArrowLeft className="h-4 w-4" /> Back to {zone[0]?.name ?? "home"}
      </Link>

      {/* store hero */}
      <div className="relative mt-4 overflow-hidden rounded-(--radius-xl)">
        <Img src={store.cover} alt={store.name} className="h-48 md:h-60" eager />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/55 to-ink/5" />
        <div aria-hidden className="hero-grain pointer-events-none absolute inset-0" />
        <div className="absolute bottom-0 left-0 right-0 p-5 md:p-7">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-white/12 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white/85 ring-1 ring-inset ring-white/15 backdrop-blur-sm">
                  {bt[0]?.name ?? "Store"}
                </span>
                {store.isVerified && (
                  <span
                    className="flex items-center gap-1 rounded-full bg-surface/95 px-2.5 py-1 text-[10px] font-extrabold"
                    style={{ color: "var(--km-primary)" }}
                  >
                    <BadgeCheck className="h-3 w-3" />
                    {store.badge === "licensed" ? "Licensed" : "Verified"}
                  </span>
                )}
              </div>
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-white md:text-4xl">
                {store.name}
              </h1>
              <p className="mt-1.5 text-sm text-white/70">{store.tagline}</p>
            </div>
            <div className="flex gap-2">
              <a
                href={`tel:${phone}`}
                className="tap flex items-center gap-1.5 rounded-full bg-white/15 px-4 py-2.5 text-sm font-bold text-white ring-1 ring-inset ring-white/20 backdrop-blur-sm transition hover:bg-white/25"
              >
                <Phone className="h-4 w-4" /> Call
              </a>
              <a
                href={`https://wa.me/${phone.replace(/^0/, "254")}`}
                target="_blank"
                rel="noreferrer"
                className="tap flex items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-bold text-white transition hover:brightness-110"
                style={{ background: "var(--km-accent)" }}
              >
                <MessageCircle className="h-4 w-4" /> WhatsApp
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* meta strip */}
      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          href={`/store/${slug}/reviews`}
          className="tap flex items-center gap-1 rounded-full border border-edge bg-surface px-3 py-2 text-sm font-bold transition hover:bg-mist"
        >
          <Star className="h-3.5 w-3.5 fill-gold text-gold" />
          <span className="font-bold text-body/80">{stars(store.rating)}</span>
          <span className="font-semibold text-quiet">Reviews ({store.reviewCount})</span>
        </Link>
        <Badge tone="neutral">
          <Bike className="h-3.5 w-3.5" style={{ color: "var(--km-accent)" }} /> Delivery {ksh(store.deliveryFee)}
        </Badge>
        <Badge tone="neutral">
          <Clock className="h-3.5 w-3.5" style={{ color: "var(--km-accent)" }} /> Prep ~{store.prepMinutes} min
        </Badge>
        {store.minOrder > 0 && <Badge tone="neutral">Min order {ksh(store.minOrder)}</Badge>}
        <Badge tone={store.isOpen ? "positive" : "danger"}>
          <span
            className={`h-1.5 w-1.5 rounded-full ${store.isOpen ? "anim-pulse-soft bg-emerald-500" : "bg-rose-500"}`}
          />
          {store.isOpen ? "Open now" : "Closed right now"}
        </Badge>
        {!store.isVerified && (
          <Badge tone="warn">
            <ShieldCheck className="h-3.5 w-3.5" /> Verification in progress
          </Badge>
        )}
      </div>

      {store.description && (
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-quiet">{store.description}</p>
      )}

      {(!store.isVerified || store.status !== "approved") ? (
        <div className="mt-8 rounded-(--radius-lg) border border-amber-300 bg-amber-50 p-5 dark:border-amber-500/30 dark:bg-amber-500/10">
          <p className="font-display text-lg font-extrabold">This store is being verified</p>
          <p className="mt-1 text-sm text-quiet">
            Products and ordering will appear here after admin verification. If you own this store, you can continue setup from your vendor dashboard.
          </p>
        </div>
      ) : (
      <>
      {/* This store's own hot deals ? the full list, not the 4-card teaser */}
      {storeDeals.length > 0 && (
        <section id="hot-deals" className="mt-7 scroll-mt-28">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-edge pb-3">
            <div className="flex items-center gap-3">
              <span
                className="flex h-10 w-10 items-center justify-center rounded-full text-ink"
                style={{ background: "var(--km-accent)" }}
              >
                <Flame className="h-5 w-5" />
              </span>
              <div>
                <p className="eyebrow">Limited time</p>
                <h2 className="font-display text-xl font-extrabold tracking-tight md:text-2xl">
                  Hot deals at {store.name}
                </h2>
                <p className="mt-0.5 text-xs text-quiet">
                  {storeDeals.length} live offer{storeDeals.length === 1 ? "" : "s"}. All stock, no filtering.
                </p>
              </div>
            </div>
            <Link
              href="/deals"
              className="tap flex items-center gap-1.5 rounded-full border border-edge bg-surface px-4 py-2 text-xs font-bold transition hover:border-(--km-primary)/40"
            >
              All deals in {zone[0]?.name ?? "zone"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3.5 md:grid-cols-3 lg:grid-cols-4">
            {storeDeals.map((deal) => (
              <DealCard key={deal.id} deal={deal} />
            ))}
          </div>
        </section>
      )}

      {/* Store announcements */}
      {showStoreFeatures && announcements.length > 0 && (
        <StoreAnnouncements announcements={announcements} storeName={store.name} />
      )}

      {/* Operating hours */}
      {showStoreFeatures && (
        <OperatingHours
          hours={operatingHours}
          isOpen={store.isOpen}
          nextOpen={store.isOpen ? undefined : "Tomorrow 8:00 AM"}
        />
      )}

      <div className="mt-6 pb-4">
        {storeData.flowType === "menu" ? (
          <MenuFlow store={storeData} categories={catList} products={productList} />
        ) : storeData.flowType === "reorder" ? (
          <ReorderFlow store={storeData} products={productList} lastOrder={lastOrder} />
        ) : storeData.flowType === "pharmacy" ? (
          <PharmacyFlow
            store={storeData}
            products={productList}
            restrictedCount={restrictedCount}
          />
        ) : (
          <ShopFlow store={storeData} categories={catList} products={productList} />
        )}
      </div>

      {showStoreFeatures && popularItems.length > 0 && (
        <PopularItems items={popularItems} storeSlug={store.slug} />
      )}

      {showStoreFeatures && similarStoreRows.length > 0 && (
        <SimilarStores
          stores={similarStoreRows.map((s: any) => ({
            id: s.id,
            slug: s.slug,
            name: s.name,
            tagline: s.tagline,
            cover: s.cover,
            rating: s.rating,
            reviewCount: s.reviewCount,
            deliveryFee: s.deliveryFee,
            isOpen: s.isOpen,
            isVerified: s.isVerified,
            typeName: s.typeName,
          }))}
          currentStoreId={store.id}
          currentStoreName={store.name}
        />
      )}
      </>
      )}
      </div>
    </>
  );
}
