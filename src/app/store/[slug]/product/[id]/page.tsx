import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/db";
import {
  deals,
  productPhotos,
  productReviews,
  products,
  storeCategories,
  stores,
} from "@/db/schema";
import { and, asc, desc, eq, gt, ne } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";
import { absoluteImageUrl, breadcrumbJsonLd, pageMetadata, privatePageMetadata, siteUrl } from "@/lib/seo";
import { ProductDetailClient } from "@/components/store/ProductDetailClient";
import { JsonLd } from "@/components/seo/JsonLd";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}): Promise<Metadata> {
  const { slug, id } = await params;
  const productId = Number(id);
  if (!Number.isInteger(productId) || productId <= 0) return privatePageMetadata("Product not found");

  const [p] = await db
    .select({
      name: products.name,
      description: products.description,
      price: products.price,
      image: products.image,
      storeName: stores.name,
    })
    .from(products)
    .innerJoin(stores, eq(products.storeId, stores.id))
    .where(and(eq(products.id, productId), eq(stores.slug, slug)))
    .limit(1);
  if (!p) return privatePageMetadata("Product not found");

  return pageMetadata({
    title: `${p.name} · KSh ${p.price}`,
    description:
      p.description?.trim() || `${p.name} for KSh ${p.price} from ${p.storeName} on PataKaribu.`,
    path: `/store/${encodeURIComponent(slug)}/product/${productId}`,
  });
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const productId = Number(id);
  if (!Number.isInteger(productId) || productId <= 0) notFound();

  const [store] = await db
    .select()
    .from(stores)
    .where(eq(stores.slug, slug))
    .limit(1);
  if (!store) notFound();

  const [p] = await db
    .select()
    .from(products)
    .where(and(eq(products.id, productId), eq(products.storeId, store.id)))
    .limit(1);
  if (!p) notFound();

  const user = await getSessionUser();

  const [photos, dealRows, reviews, related, category] = await Promise.all([
    db
      .select()
      .from(productPhotos)
      .where(eq(productPhotos.productId, productId))
      .orderBy(asc(productPhotos.sortOrder), asc(productPhotos.id)),
    db
      .select()
      .from(deals)
      .where(
        and(
          eq(deals.productId, productId),
          eq(deals.isApproved, true),
          gt(deals.endsAt, new Date())
        )
      )
      .orderBy(desc(deals.endsAt))
      .limit(1),
    db
      .select()
      .from(productReviews)
      .where(eq(productReviews.productId, productId))
      .orderBy(desc(productReviews.createdAt))
      .limit(100),
    p.categoryId
      ? db
          .select()
          .from(products)
          .where(
            and(
              eq(products.storeId, store.id),
              eq(products.categoryId, p.categoryId),
              ne(products.id, productId),
              eq(products.isActive, true)
            )
          )
          .orderBy(desc(products.id))
          .limit(8)
      : Promise.resolve([]),
    p.categoryId
      ? db
          .select({ id: storeCategories.id, name: storeCategories.name })
          .from(storeCategories)
          .where(eq(storeCategories.id, p.categoryId))
          .limit(1)
      : Promise.resolve([]),
  ]);

  const deal = dealRows[0] ?? null;
  if (deal && deal.stockLimit - deal.sold <= 0) {
    return notFound();
  }

  const gallery = [
    ...(p.image ? [{ id: 0, image: p.image, caption: p.name }] : []),
    ...photos.map((ph) => ({ id: ph.id, image: ph.image, caption: ph.caption })),
  ];

  const ratingAvg =
    reviews.length > 0
      ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length / 10
      : store.rating / 10;

  const productStructuredData = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.description ?? undefined,
    image: absoluteImageUrl(p.image),
    sku: `patakaribu-product-${p.id}`,
    brand: { "@type": "Brand", name: store.name },
    offers: {
      "@type": "Offer",
      priceCurrency: "KES",
      price: deal?.price ?? p.price,
      availability:
        p.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url: siteUrl(`/store/${encodeURIComponent(slug)}/product/${productId}`),
    },
    ...(reviews.length > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: ratingAvg,
            reviewCount: reviews.length,
          },
        }
      : {}),
  };
  const productBreadcrumb = breadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Stores", path: "/stores" },
    { name: store.name, path: `/store/${encodeURIComponent(slug)}` },
    { name: p.name, path: `/store/${encodeURIComponent(slug)}/product/${productId}` },
  ]);

  return (
    <>
      <JsonLd value={[productStructuredData, productBreadcrumb]} />
      <ProductDetailClient
      product={{
        id: p.id,
        name: p.name,
        description: p.description ?? "",
        price: p.price,
        image: p.image ?? undefined,
        stock: p.stock,
        categoryId: p.categoryId ?? undefined,
        options: (p.options as never[]) ?? undefined,
      }}
      deal={
        deal
          ? { id: deal.id, price: deal.price, stockLimit: deal.stockLimit, sold: deal.sold, endsAt: deal.endsAt.toISOString() }
          : null
      }
      gallery={gallery}
      store={{
        id: store.id,
        slug: store.slug,
        name: store.name,
        phone: store.phone ?? "",
        isVerified: store.isVerified,
        deliveryFee: store.deliveryFee,
        minOrder: store.minOrder,
        prepMinutes: store.prepMinutes,
      }}
      categoryName={category[0]?.name ?? ""}
      reviews={reviews.map((r) => ({
        id: r.id,
        customerName: r.customerName,
        rating: r.rating,
        comment: r.comment,
        isVerified: r.isVerified,
        createdAt: r.createdAt.toISOString(),
      }))}
      ratingAvg={ratingAvg}
      related={related.map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description ?? undefined,
        price: r.price,
        image: r.image ?? undefined,
        stock: r.stock,
      }))}
      canReview={Boolean(user)}
      />
    </>
  );
}
