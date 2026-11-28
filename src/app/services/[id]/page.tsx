import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Camera,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { db } from "@/db";
import { listings, servicePhotos, zones } from "@/db/schema";
import { and, asc, desc, eq, ne } from "drizzle-orm";
import { Img } from "@/components/Img";
import { SaveButton } from "@/components/wishlist/SaveButton";
import { PhotoGallery, type GalleryPhoto } from "@/components/PhotoGallery";
import { Badge } from "@/components/ui";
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
  if (!Number.isInteger(numId) || numId <= 0) return privatePageMetadata("Service not found");

  const [service] = await db
    .select({
      title: listings.title,
      description: listings.description,
      price: listings.price,
      image: listings.image,
      zoneName: zones.name,
    })
    .from(listings)
    .innerJoin(zones, eq(listings.zoneId, zones.id))
    .where(
      and(
        eq(listings.id, numId),
        eq(listings.kind, "service"),
        eq(listings.isActive, true),
      ),
    )
    .limit(1)
    .$dynamic();
  if (!service) return privatePageMetadata("Service not found");

  return pageMetadata({
    title: `${service.title} · ${service.zoneName ?? "Kenya"}`,
    description:
      service.description?.trim() ||
      `${service.title} in ${service.zoneName ?? "your area"}. Book directly with the provider on PataKaribu.`,
    path: `/services/${numId}`,
  });
}

export default async function ServiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const numId = Number(id);
  if (!Number.isFinite(numId)) notFound();

  const [service] = await db
    .select()
    .from(listings)
    .where(
      and(eq(listings.id, numId), eq(listings.kind, "service"), eq(listings.isActive, true))
    )
    .$dynamic();
  if (!service) notFound();

  const [photoRows, zoneRows, moreRows, relatedRows] = await Promise.all([
    db
      .select()
      .from(servicePhotos)
      .where(eq(servicePhotos.listingId, service.id))
      .orderBy(asc(servicePhotos.sortOrder), asc(servicePhotos.id)),
    db.select().from(zones).where(eq(zones.id, service.zoneId)),
    db
      .select()
      .from(listings)
      .where(
        and(
          eq(listings.kind, "service"),
          eq(listings.isActive, true),
          eq(listings.sellerPhone, service.sellerPhone),
          ne(listings.id, service.id)
        )
      )
      .orderBy(desc(listings.createdAt))
      .limit(3)
      .$dynamic(),
    db
      .select()
      .from(listings)
      .where(
        and(
          eq(listings.kind, "service"),
          eq(listings.isActive, true),
          eq(listings.category, service.category),
          ne(listings.id, service.id),
          ne(listings.sellerPhone, service.sellerPhone)
        )
      )
      .orderBy(desc(listings.createdAt))
      .limit(3)
      .$dynamic(),
  ]);

  const zoneName = zoneRows[0]?.name ?? "Rafiki";
  const phone = service.sellerPhone;
  const rate = service.rateNote ?? ksh(service.price);
  const whatsappHref = `https://wa.me/${phone.replace(/^0/, "254")}?text=${encodeURIComponent(
    `Hi ${service.sellerName}, I saw "${service.title}" on PataKaribu. Are you available for a job?`
  )}`;

  const photos: GalleryPhoto[] = photoRows.map((p) => ({
    id: p.id,
    image: p.image,
    caption: p.caption,
  }));

  const serviceStructuredData = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: service.title,
    description: service.description ?? undefined,
    image: absoluteImageUrl(service.image ?? photos[0]?.image),
    areaServed: zoneName,
    provider: {
      "@type": "LocalBusiness",
      name: service.sellerName,
      telephone: service.sellerPhone,
      address: {
        "@type": "PostalAddress",
        addressLocality: zoneName,
        addressCountry: "KE",
      },
    },
    offers: {
      "@type": "Offer",
      priceCurrency: "KES",
      price: service.price,
      availability: "https://schema.org/InStock",
      url: siteUrl(`/services/${numId}`),
    },
  };
  const serviceBreadcrumb = breadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Services", path: "/services" },
    { name: service.title, path: `/services/${numId}` },
  ]);

  return (
    <>
      <JsonLd value={[serviceStructuredData, serviceBreadcrumb]} />
      <div className="mx-auto max-w-4xl px-4 pb-10">
      <Link
        href="/#services"
        className="mt-6 inline-flex items-center gap-1.5 text-sm font-bold text-quiet transition hover:text-body"
      >
        <ArrowLeft className="h-4 w-4" /> Services near you
      </Link>

      <header className="mt-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="brand">
            <Wrench className="h-3 w-3" /> {service.category}
          </Badge>
          <Badge tone="neutral">
            <MapPin className="h-3 w-3" /> {zoneName}
          </Badge>
          {photos.length > 0 && (
            <Badge tone="neutral">
              <Camera className="h-3 w-3" /> {photos.length} photos of work
            </Badge>
          )}
        </div>

        <h1 className="font-display mt-3 text-2xl font-extrabold tracking-tight md:text-4xl">
          {service.title}
        </h1>

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-quiet">
          <span className="flex items-center gap-1.5 font-bold text-body/80">
            <BadgeCheck className="h-4 w-4" style={{ color: "var(--km-primary)" }} />
            {service.sellerName}
          </span>
          <span className="text-faint">·</span>
          <span>Posted {timeAgo(service.createdAt)}</span>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <p className="font-display price mr-auto text-xl font-extrabold" style={{ color: "var(--km-accent)" }}>
            {rate}
          </p>
          <a
            href={`tel:${phone}`}
            className="tap inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2.5 text-sm font-extrabold text-white transition hover:bg-ink2"
          >
            <Phone className="h-4 w-4" /> Call
          </a>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noreferrer"
            className="tap inline-flex items-center gap-1.5 rounded-full border border-edge bg-surface px-4 py-2.5 text-sm font-extrabold text-body transition hover:border-(--km-primary)/40"
          >
            <MessageCircle className="h-4 w-4" /> WhatsApp
          </a>
          <SaveButton
            draft={{
              kind: "listing",
              id: service.id,
              title: service.title,
              image: service.image ?? undefined,
              price: service.price,
              subtitle: `${service.category} · Service`,
              sellerName: service.sellerName,
              sellerPhone: service.sellerPhone,
            }}
          />
        </div>
      </header>

      {photos.length > 0 ? (
        <section className="mt-6" aria-label={`Work by ${service.sellerName}`}>
          <PhotoGallery photos={photos} owner={service.sellerName} />
        </section>
      ) : (
        service.image && (
          <div className="mt-6 overflow-hidden rounded-(--radius-lg)">
            <Img src={service.image} alt={service.title} className="aspect-[16/10]" eager />
          </div>
        )
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_300px]">
        <div>
          <h2 className="font-display text-lg font-extrabold">About this service</h2>
          <p className="mt-2 text-sm leading-relaxed text-quiet">
            {service.description ??
              `${service.sellerName} takes bookings directly. Ask about scope, timing and the final price before the job starts.`}
          </p>

          <h2 className="font-display mt-7 text-lg font-extrabold">How it works</h2>
          <ol className="mt-3 space-y-3">
            <Step
              n={1}
              title="Look at the work"
              text="Every photo here is a job this provider has actually done, not a stock image."
            />
            <Step
              n={2}
              title="Call or WhatsApp"
              text="Agree the scope, the price and the time straight with the provider."
            />
            <Step
              n={3}
              title="Pay them directly"
              text="No booking fee, no commission. PataKaribu stays out of the deal."
            />
          </ol>
        </div>

        <aside className="h-fit lg:sticky lg:top-24">
          <div className="card p-5">
            <p className="eyebrow">Rate</p>
            <p className="price mt-1 text-lg font-extrabold" style={{ color: "var(--km-accent)" }}>
              {rate}
            </p>

            <div className="mt-4 flex items-center gap-3 border-t border-edge pt-4">
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-white"
                style={{ background: "var(--km-primary)" }}
              >
                {service.sellerName.slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold">{service.sellerName}</p>
                <p className="flex items-center gap-1 text-[11px] font-bold text-quiet">
                  <MapPin className="h-3 w-3" /> {zoneName} · local pro
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-2">
              <a
                href={`tel:${phone}`}
                className="tap inline-flex items-center justify-center gap-1.5 rounded-full bg-ink px-4 py-2.5 text-sm font-extrabold text-white transition hover:bg-ink2"
              >
                <Phone className="h-4 w-4" /> Call {service.sellerName}
              </a>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noreferrer"
                className="tap inline-flex items-center justify-center gap-1.5 rounded-full border border-edge bg-surface px-4 py-2.5 text-sm font-extrabold text-body transition hover:border-(--km-primary)/40"
              >
                <MessageCircle className="h-4 w-4" /> WhatsApp
              </a>
            </div>

            <p className="mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-quiet">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: "var(--km-primary)" }} />
              You book {service.sellerName} directly. PataKaribu takes no cut and is not part of the deal.
            </p>
          </div>
        </aside>
      </div>

      {moreRows.length > 0 && (
        <section className="mt-9" aria-label={`More from ${service.sellerName}`}>
          <h2 className="font-display text-lg font-extrabold">More from {service.sellerName}</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {moreRows.map((s) => (
              <RelatedService key={s.id} service={s} />
            ))}
          </div>
        </section>
      )}

      {relatedRows.length > 0 && (
        <section className="mt-9" aria-label={`Other ${service.category} providers`}>
          <div className="flex items-end justify-between gap-3">
            <h2 className="font-display text-lg font-extrabold">Other {service.category.toLowerCase()} pros</h2>
            <Link
              href="/#services"
              className="inline-flex items-center gap-1 text-xs font-bold text-quiet transition hover:text-body"
            >
              See all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {relatedRows.map((s) => (
              <RelatedService key={s.id} service={s} />
            ))}
          </div>
        </section>
      )}
      </div>
    </>
  );
}

function Step({ n, title, text }: { n: number; title: string; text: string }) {
  return (
    <li className="flex gap-3">
      <span
        className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold text-white"
        style={{ background: "var(--km-primary)" }}
      >
        {n}
      </span>
      <div>
        <p className="text-sm font-extrabold">{title}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-quiet">{text}</p>
      </div>
    </li>
  );
}

function RelatedService({ service }: { service: typeof listings.$inferSelect }) {
  return (
    <Link
      href={`/services/${service.id}`}
      className="card card-hover tap group flex gap-3 overflow-hidden p-3"
    >
      <Img
        src={service.image}
        alt={service.title}
        className="h-20 w-24 shrink-0 rounded-(--radius-sm)"
        zoom
      />
      <div className="min-w-0 py-0.5">
        <p className="line-clamp-2 text-sm font-extrabold leading-snug">{service.title}</p>
        <p className="mt-1 text-xs font-extrabold" style={{ color: "var(--km-accent)" }}>
          {service.rateNote ?? ksh(service.price)}
        </p>
        <p className="mt-1 truncate text-[11px] font-bold text-quiet">{service.sellerName}</p>
      </div>
    </Link>
  );
}
