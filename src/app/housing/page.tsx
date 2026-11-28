import { db } from "@/db";
import { housing, housingPhotos } from "@/db/schema";
import { desc, sql } from "drizzle-orm";
import { HousingClient, type House } from "@/components/community/Community";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "Houses for rent near you",
  description:
    "Browse verified houses for rent on PataKaribu, with rent, deposit, bedrooms, photos and landlord contact details.",
  path: "/housing",
});

export default async function HousingPage() {
  const [rows, counts] = await Promise.all([
    db.select().from(housing).orderBy(desc(housing.createdAt)).$dynamic(),
    db
      .select({ housingId: housingPhotos.housingId, count: sql<number>`count(*)` })
      .from(housingPhotos)
      .groupBy(housingPhotos.housingId),
  ]);

  const houses: House[] = rows.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    image: r.image,
    rent: r.rent,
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

  return <HousingClient initial={houses} />;
}
