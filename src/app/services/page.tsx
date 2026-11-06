import { db } from "@/db";
import { listings, zones } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { MarketplaceClient } from "@/components/community/Community";

export const dynamic = "force-dynamic";

export default async function ServicesPage() {
  const zone = (await db.select().from(zones).where(eq(zones.isActive, true)).limit(1))[0];
  const rows = await db
    .select()
    .from(listings)
    .where(and(eq(listings.isActive, true), eq(listings.zoneId, zone?.id ?? 1), eq(listings.kind, "service")))
    .orderBy(desc(listings.createdAt))
    .$dynamic();

  const listingData = rows.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    price: r.price,
    category: r.category,
    condition: r.condition,
    image: r.image,
    sellerName: r.sellerName,
    sellerPhone: r.sellerPhone,
    isNegotiable: r.isNegotiable,
    kind: r.kind,
    rateNote: r.rateNote,
    createdAt: r.createdAt.toISOString(),
  }));

  return <MarketplaceClient initial={listingData} zoneName={zone?.name ?? "Rafiki"} title="Services" sub="Neighbours offering services near you — fundis, salons, tutors, movers and more. Call them directly." />;
}
