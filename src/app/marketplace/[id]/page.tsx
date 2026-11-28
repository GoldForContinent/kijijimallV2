import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ChevronRight, Flag, ShieldCheck } from "lucide-react";
import { db } from "@/db";
import { listingPhotos, listings, zones } from "@/db/schema";
import { and, asc, desc, eq, ne } from "drizzle-orm";
import { PhotoGallery, type GalleryPhoto } from "@/components/PhotoGallery";
import { SaveButton } from "@/components/wishlist/SaveButton";
import { Badge, Card, Notice } from "@/components/ui";
import { Img } from "@/components/Img";
import { ksh, timeAgo } from "@/lib/utils";
import { absoluteImageUrl, breadcrumbJsonLd, pageMetadata, privatePageMetadata, siteUrl } from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) return privatePageMetadata("Listing not found");

  const [l] = await db
    .select({
      title: listings.title,
      description: listings.description,
      price: listings.price,
      kind: listings.kind,
      isActive: listings.isActive,
    })
    .from(listings)
    .where(eq(listings.id, numId))
    .limit(1);
  if (!l || l.kind !== "item" || !l.isActive) return privatePageMetadata("Listing not found");

  return pageMetadata({
    title: `${l.title} · KSh ${l.price}`,
    description:
      l.description?.trim() || `${l.title} for KSh ${l.price} on the PataKaribu marketplace.`,
    path: `/marketplace/${numId}`,
  });
}

export default async function ListingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) notFound();

  const [listing] = await db
    .select()
    .from(listings)
    .where(and(eq(listings.id, numId), eq(listings.kind, "item")))
    .limit(1);
  if (!listing) notFound();

  const [zone, photos, related] = await Promise.all([
    db.select().from(zones).where(eq(zones.id, listing.zoneId)).limit(1),
    db
      .select()
      .from(listingPhotos)
      .where(eq(listingPhotos.listingId, numId))
      .orderBy(asc(listingPhotos.sortOrder), asc(listingPhotos.id)),
    db
      .select()
      .from(listings)
      .where(
        and(
          eq(listings.kind, "item"),
          eq(listings.isActive, true),
          eq(listings.category, listing.category),
          ne(listings.id, numId)
        )
      )
      .orderBy(desc(listings.createdAt))
      .limit(6),
  ]);

  const gallery: GalleryPhoto[] = [
    ...(listing.image ? [{ id: 0, image: listing.image, caption: listing.title }] : []),
    ...photos.map((p) => ({ id: p.id, image: p.image, caption: p.caption })),
  ];

  const waText = encodeURIComponent(`Hi, is the ${listing.title} still available?`);
  const waPhone = listing.sellerPhone.replace(/^0/, "254");

  const listingStructuredData = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: listing.title,
    description: listing.description ?? undefined,
    image: absoluteImageUrl(gallery[0]?.image),
    offers: {
      "@type": "Offer",
      priceCurrency: "KES",
      price: listing.price,
      availability: listing.isSold
        ? "https://schema.org/OutOfStock"
        : "https://schema.org/InStock",
      url: siteUrl(`/marketplace/${numId}`),
    },
  };
  const listingBreadcrumb = breadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Marketplace", path: "/marketplace" },
    { name: listing.title, path: `/marketplace/${numId}` },
  ]);

  return (
    <>
      <JsonLd value={[listingStructuredData, listingBreadcrumb]} />
      <div className="mx-auto max-w-6xl px-4 py-6">
      <Link href="/marketplace" className="tap inline-flex items-center gap-1.5 text-xs font-bold text-quiet transition hover:text-body">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Marketplace
      </Link>

      <Notice icon={<ShieldCheck className="h-4 w-4" />} className="mt-4">
        <strong>Deal safely:</strong> meet in a public place, inspect before paying, and never pay in advance.
        PataKaribu is not a party to these transactions.
      </Notice>

      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        {/* gallery */}
        <div className="min-w-0">
          <PhotoGallery photos={gallery} owner={listing.title} />
          {gallery.length === 0 && (
            <Card className="flex h-80 items-center justify-center">
              <p className="text-sm text-quiet">No photos for this item yet.</p>
            </Card>
          )}
        </div>

        {/* details */}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral">{listing.category}</Badge>
            <Badge tone="neutral">
              <span className="font-bold">{listing.condition}</span>
            </Badge>
            {listing.isNegotiable && <Badge tone="accent">Negotiable</Badge>}
            {listing.isSold ? (
              <Badge tone="danger">Already sold</Badge>
            ) : (
              <Badge tone="brand">Available</Badge>
            )}
          </div>

          <h1 className="font-display mt-2 text-2xl font-extrabold tracking-tight md:text-3xl">{listing.title}</h1>

          <div className="price mt-3 text-3xl font-extrabold">{ksh(listing.price)}</div>
          <p className="mt-1 text-xs text-quiet">
            Posted {timeAgo(listing.createdAt.toISOString())} · {zone[0]?.name ?? "Rafiki zone"}
          </p>

          {listing.description && (
            <div className="mt-5">
              <h2 className="text-sm font-extrabold">Description</h2>
              <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-body/85">{listing.description}</p>
            </div>
          )}

          {/* seller card */}
          <Card className="mt-6 p-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full tint-brand text-sm font-extrabold">
                {listing.sellerName.trim().charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-extrabold">{listing.sellerName}</p>
                <p className="text-[11px] text-quiet">Private seller · {zone[0]?.name ?? "Rafiki zone"}</p>
              </div>
              <div className="ml-auto">
                <SaveButton
                  draft={{
                    kind: "listing",
                    id: listing.id,
                    title: listing.title,
                    image: listing.image ?? undefined,
                    price: listing.price,
                    subtitle: `${listing.category} · Marketplace`,
                    sellerName: listing.sellerName,
                    sellerPhone: listing.sellerPhone,
                  }}
                />
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <a
                href={`tel:${listing.sellerPhone}`}
                aria-disabled={listing.isSold}
                className="tap flex flex-1 items-center justify-center gap-1.5 rounded-full py-3 text-sm font-extrabold text-white transition hover:brightness-110 data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50"
                data-disabled={listing.isSold}
                style={{ background: "var(--km-primary)" }}
              >
                Call seller
              </a>
              <a
                href={`https://wa.me/${waPhone}?text=${waText}`}
                aria-disabled={listing.isSold}
                target="_blank"
                rel="noreferrer"
                className="tap flex flex-1 items-center justify-center gap-1.5 rounded-full border border-edge py-3 text-sm font-extrabold transition hover:border-(--km-primary)/40 data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50"
                data-disabled={listing.isSold}
              >
                WhatsApp
              </a>
              <button
                className="tap flex items-center justify-center rounded-full border border-edge px-4 text-quiet transition hover:border-danger/40 hover:text-danger"
                aria-label="Report listing"
              >
                <Flag className="h-4 w-4" />
              </button>
            </div>
            {listing.isSold && (
              <p className="mt-3 text-xs font-bold text-rose-600 dark:text-rose-400">
                This item is marked as sold. You can still save it for reference.
              </p>
            )}
            {!listing.isSold && (
              <p className="mt-3 text-[11px] text-quiet">
                Tip: these are private deals. PataKaribu doesn&apos;t handle the money, so meet in person.
              </p>
            )}
          </Card>
        </div>
      </div>

      {/* related */}
      {related.length > 0 && (
        <section className="mt-12">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="eyebrow">Keep browsing</p>
              <h2 className="font-display text-xl font-extrabold">Similar posts</h2>
            </div>
            <Link href="/marketplace" className="inline-flex items-center gap-1 text-xs font-bold transition hover:opacity-75">
              All posts <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-4 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((r) => (
              <Link key={r.id} href={`/marketplace/${r.id}`} className="tap">
                <Card as="article" hover className="group flex flex-col overflow-hidden">
                  <div className="relative">
                    <Img src={r.image} alt={r.title} className="h-40" zoom />
                    <div className="absolute left-2 top-2">
                      <Badge tone="neutral">{r.category}</Badge>
                    </div>
                    {r.isSold && (
                      <span className="absolute bottom-2 left-2 rounded-full bg-ink/75 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white backdrop-blur-sm">
                        Sold
                      </span>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <p className="truncate text-sm font-extrabold">{r.title}</p>
                    <p className="price mt-1 text-base font-extrabold">{ksh(r.price)}</p>
                    <p className="mt-1 text-[11px] text-quiet">{r.sellerName} · {timeAgo(r.createdAt.toISOString())}</p>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}
      </div>
    </>
  );
}
