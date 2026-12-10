import { db } from "@/db";
import { housing, housingPhotos, zones } from "@/db/schema";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { HousingClient, type House } from "@/components/community/Community";
import { getSessionUser } from "@/lib/session";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "Houses for rent and short stays near you",
  description:
    "Browse verified houses for rent and Airbnb-style short stays on PataKaribu, with rent or nightly price, photos and landlord contact details.",
  path: "/housing",
});

export default async function HousingPage() {
  const [rows, counts, zoneRows, user] = await Promise.all([
    db.select().from(housing).where(and(eq(housing.isActive, true), eq(housing.status, "verified"))).orderBy(desc(housing.createdAt)).$dynamic(),
    db
      .select({ housingId: housingPhotos.housingId, count: sql<number>`count(*)` })
      .from(housingPhotos)
      .groupBy(housingPhotos.housingId),
    db.select({ id: zones.id, name: zones.name }).from(zones).where(eq(zones.isActive, true)).orderBy(asc(zones.name)),
    getSessionUser(),
  ]);

  const houses: House[] = rows.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    image: r.image,
    listingType: r.listingType,
    rent: r.rent,
    nightlyRate: r.nightlyRate,
    minNights: r.minNights,
    maxGuests: r.maxGuests,
    deposit: r.deposit,
    bedrooms: r.bedrooms,
    bathrooms: r.bathrooms,
    amenities: r.amenities,
    address: r.address,
    landlordName: r.landlordName,
    landlordPhone: r.landlordPhone,
    isVerified: r.status === "verified",
    photoCount: counts.find((c) => c.housingId === r.id)?.count ?? 0,
  }));

  return (
    <HousingClient
      initial={houses}
      zones={zoneRows}
      isLandlord={user?.role === "landlord" || user?.role === "admin"}
    />
  );
}
