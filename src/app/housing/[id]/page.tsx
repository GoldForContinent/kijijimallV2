import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  BadgeCheck,
  Bath,
  BedDouble,
  Camera,
  MapPin,
  MessageCircle,
  Phone,
  PiggyBank,
  ShieldCheck,
} from "lucide-react";
import { db } from "@/db";
import { housing, housingPhotos, zones } from "@/db/schema";
import { and, asc, desc, eq, ne } from "drizzle-orm";
import { PhotoGallery, type GalleryPhoto } from "@/components/PhotoGallery";
import { ViewingForm } from "@/components/community/Community";
import { Badge, Notice } from "@/components/ui";
import { ksh } from "@/lib/utils";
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
  if (!Number.isInteger(numId) || numId <= 0) return privatePageMetadata("House not found");

  const [house] = await db
    .select({
      title: housing.title,
      description: housing.description,
      rent: housing.rent,
      nightlyRate: housing.nightlyRate,
      listingType: housing.listingType,
      zoneName: zones.name,
      status: housing.status,
    })
    .from(housing)
    .innerJoin(zones, eq(housing.zoneId, zones.id))
    .where(eq(housing.id, numId))
    .limit(1)
    .$dynamic();
  if (!house || house.status !== "verified") return privatePageMetadata("House not found");

  const priceLine =
    house.listingType === "stay"
      ? `KSh ${house.nightlyRate ?? 0} per night`
      : `KSh ${house.rent} per month`;

  return pageMetadata({
    title: `${house.title} · ${house.zoneName ?? "Kenya"}`,
    description:
      house.description?.trim() ||
      `${house.title} in ${house.zoneName ?? "your area"} for ${priceLine}. View verified details on PataKaribu.`,
    path: `/housing/${numId}`,
  });
}

export default async function HousingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const numId = Number(id);
  const [h] = await db.select().from(housing).where(eq(housing.id, numId)).$dynamic();
  if (!h || !h.isActive || h.status !== "verified") notFound();

  const stay = h.listingType === "stay";
  const price = stay ? h.nightlyRate ?? 0 : h.rent;

  const [photoRows, relatedRows] = await Promise.all([
    db
      .select()
      .from(housingPhotos)
      .where(eq(housingPhotos.housingId, h.id))
      .orderBy(asc(housingPhotos.sortOrder), asc(housingPhotos.id)),
    db
      .select()
      .from(housing)
      .where(
        and(
          eq(housing.status, "verified"),
          eq(housing.isActive, true),
          eq(housing.zoneId, h.zoneId),
          ne(housing.id, h.id)
        )
      )
      .orderBy(desc(housing.createdAt))
      .limit(6),
  ]);

  const photos: GalleryPhoto[] = photoRows.length
    ? photoRows.map((p) => ({
        id: p.id,
        image: p.image,
        caption: p.caption,
      }))
    : h.image
    ? [{ id: 0, image: h.image, caption: null }]
    : [];

  const verified = h.status === "verified";
  const phone = h.landlordPhone;

  const houseStructuredData = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: h.title,
    description: h.description ?? undefined,
    image: absoluteImageUrl(photos[0]?.image),
    additionalProperty: [
      { "@type": "PropertyValue", name: "Bedrooms", value: h.bedrooms },
      { "@type": "PropertyValue", name: "Bathrooms", value: h.bathrooms },
      stay
        ? { "@type": "PropertyValue", name: "Minimum nights", value: h.minNights }
        : { "@type": "PropertyValue", name: "Deposit", value: `KES ${h.deposit}` },
    ],
    offers: {
      "@type": "Offer",
      priceCurrency: "KES",
      price,
      availability: "https://schema.org/InStock",
      url: siteUrl(`/housing/${numId}`),
    },
  };
  const houseBreadcrumb = breadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Houses", path: "/housing" },
    { name: h.title, path: `/housing/${numId}` },
  ]);

  return (
    <>
      <JsonLd value={[houseStructuredData, houseBreadcrumb]} />
      <div className="mx-auto max-w-3xl px-4">
      <Link
        href="/housing"
        className="mt-6 inline-flex items-center gap-1.5 text-sm font-bold text-quiet transition hover:text-body"
      >
        <ArrowLeft className="h-4 w-4" /> All houses
      </Link>

      {photos.length > 0 && (
        <section className="mt-4" aria-label={`Photos of ${h.title}`}>
          <PhotoGallery photos={photos} owner={h.title} />
        </section>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {verified ? (
          <span
            className="flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-xs font-extrabold shadow-sm ring-1 ring-inset ring-edge"
            style={{ color: "var(--km-primary)" }}
          >
            <BadgeCheck className="h-4 w-4" /> Verified by PataKaribu
          </span>
        ) : (
          <Badge tone="warn" className="px-3 py-1.5 text-xs">
            Verification in progress
          </Badge>
        )}
        {stay && (
          <span
            className="flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-extrabold text-white"
            style={{ background: "var(--km-accent)" }}
          >
            Short stay
          </span>
        )}
        {photos.length > 0 && (
          <Badge tone="neutral">
            <Camera className="h-3 w-3" /> {photos.length} photos
          </Badge>
        )}
      </div>

      <h1 className="font-display mt-3 text-2xl font-extrabold tracking-tight md:text-3xl">{h.title}</h1>
      <p className="mt-1.5 flex items-center gap-1.5 text-sm text-quiet">
        <MapPin className="h-4 w-4 shrink-0" /> {h.address}
      </p>
      {h.description && <p className="mt-3 max-w-2xl text-sm leading-relaxed text-quiet">{h.description}</p>}

      <div className="mt-5 grid grid-cols-3 gap-3">
        <Fact icon={<BedDouble className="h-4 w-4" />} label="Bedrooms" value={String(h.bedrooms)} />
        <Fact icon={<Bath className="h-4 w-4" />} label="Bathrooms" value={String(h.bathrooms)} />
        {stay ? (
          <Fact
            icon={<PiggyBank className="h-4 w-4" />}
            label={h.maxGuests ? "Sleeps" : "Min stay"}
            value={h.maxGuests ? `${h.maxGuests} guests` : `${h.minNights} night${h.minNights === 1 ? "" : "s"}`}
          />
        ) : (
          <Fact icon={<PiggyBank className="h-4 w-4" />} label="Deposit" value={ksh(h.deposit)} />
        )}
      </div>

      {h.amenities.length > 0 && (
        <div className="mt-5">
          <p className="eyebrow mb-2.5">Amenities</p>
          <div className="flex flex-wrap gap-2">
            {h.amenities.map((a) => (
              <span key={a} className="tint rounded-full px-3 py-1.5 text-xs font-bold">
                {a}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="relative mt-6 flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-(--radius-lg) bg-ink p-5 text-white shadow-md md:p-6">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(70% 130% at 0% 0%, color-mix(in srgb, var(--km-primary) 36%, transparent), transparent 58%)",
          }}
        />
        <div className="relative">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-white/50">
            {stay ? "Nightly rate" : "Monthly rent"}
          </p>
          <p className="font-display price mt-1 text-3xl font-extrabold">
            {ksh(price)}
            <span className="text-sm font-semibold text-white/55">{stay ? "/night" : "/mo"}</span>
          </p>
          {stay && h.cleaningFee > 0 && (
            <p className="mt-1 text-[11px] font-semibold text-white/60">
              + {ksh(h.cleaningFee)} cleaning fee
            </p>
          )}
        </div>
        <div className="relative flex gap-2">
          <a
            href={`tel:${phone}`}
            className="tap flex items-center gap-1.5 rounded-full bg-white/15 px-4 py-2.5 text-sm font-bold ring-1 ring-inset ring-white/20 backdrop-blur-sm transition hover:bg-white/25"
          >
            <Phone className="h-4 w-4" /> Call
          </a>
          <a
            href={`https://wa.me/${phone.replace(/^0/, "254")}?text=${encodeURIComponent(
              stay
                ? `Hi, I'd like to book the ${h.title} on PataKaribu.`
                : `Hi, I'd like to view the ${h.title} on PataKaribu.`
            )}`}
            target="_blank"
            rel="noreferrer"
            className="tap flex items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-bold text-white transition hover:brightness-110"
            style={{ background: "var(--km-primary)" }}
          >
            <MessageCircle className="h-4 w-4" /> WhatsApp
          </a>
        </div>
      </div>

      <div className="mt-6 mb-6 grid gap-4 md:grid-cols-2">
        <div className="card p-5">
          <h2 className="font-display text-base font-extrabold">{stay ? "Book this stay" : "Request a viewing"}</h2>
          <p className="mb-4 mt-1 text-xs leading-relaxed text-quiet">
            {h.landlordName} will confirm {stay ? "availability and the total" : "a time that works"}. No booking
            fees, ever.
          </p>
          <ViewingForm
            houseId={h.id}
            landlordName={h.landlordName}
            listingType={h.listingType}
            nightlyRate={h.nightlyRate}
            minNights={h.minNights}
            maxGuests={h.maxGuests}
          />
        </div>
        <div className="card p-5">
          <h2 className="font-display text-base font-extrabold">How verification works</h2>
          <ul className="mt-3.5 space-y-3 text-sm text-quiet">
            <li className="flex gap-2.5">
              <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--km-primary)" }} /> Our team
              visits the unit and checks photos match
            </li>
            <li className="flex gap-2.5">
              <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--km-primary)" }} /> Rent and
              deposit are confirmed with the landlord
            </li>
            <li className="flex gap-2.5">
              <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--km-primary)" }} /> Landlord ID
              is checked before the badge is issued
            </li>
          </ul>
          <Notice icon={<ShieldCheck className="h-4 w-4" />} className="mt-4">
            Never pay any rent before physically seeing the unit, not even a &ldquo;commitment fee&rdquo;.
          </Notice>
        </div>
      </div>

      {relatedRows.length > 0 && (
        <section className="mt-10 mb-10">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="eyebrow">Keep browsing</p>
              <h2 className="font-display text-xl font-extrabold">Similar houses</h2>
            </div>
            <Link href="/housing" className="inline-flex items-center gap-1 text-xs font-bold transition hover:opacity-75">
              All houses
            </Link>
          </div>
          <div className="mt-4 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {relatedRows.map((r) => (
              <Link key={r.id} href={`/housing/${r.id}`} className="tap">
                <div className="card card-hover group flex flex-col overflow-hidden">
                  <div className="relative overflow-hidden">
                    <img
                      src={r.image ?? ""}
                      alt={r.title}
                      loading="lazy"
                      className="h-36 w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06]"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/60 to-transparent p-3">
                      <p className="flex items-center gap-1 text-[11px] font-bold text-white/85">
                        <MapPin className="h-3 w-3" /> {r.address}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <p className="truncate text-sm font-extrabold">{r.title}</p>
                    <p className="price mt-1 text-base font-extrabold">
                      {ksh(r.listingType === "stay" ? r.nightlyRate ?? 0 : r.rent)}
                      <span className="text-xs font-bold text-quiet">
                        {r.listingType === "stay" ? "/night" : "/mo"}
                      </span>
                    </p>
                    <div className="mt-2 flex items-center gap-3 text-[11px] font-bold text-quiet">
                      <span>{r.bedrooms} bed</span>
                      <span>{r.bathrooms} bath</span>
                      {r.listingType === "stay" && r.maxGuests ? <span>{r.maxGuests} guests</span> : null}
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
      </div>
    </>
  );
}

function Fact({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="card p-3.5 text-center">
      <span className="tint mx-auto flex h-9 w-9 items-center justify-center rounded-full">{icon}</span>
      <p className="mt-2 text-[10px] font-extrabold uppercase tracking-wider text-quiet">{label}</p>
      <p className="price mt-0.5 text-sm font-extrabold">{value}</p>
    </div>
  );
}
