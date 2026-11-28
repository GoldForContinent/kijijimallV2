import type { Metadata } from "next";
import { db } from "@/db";
import { listings } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { MarketplaceClient } from "@/components/community/Community";
import { getActiveZone } from "@/lib/zone";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const zone = await getActiveZone();
  const zoneName = zone?.name ?? "Rafiki";
  return pageMetadata({
    title: `Local services in ${zoneName}`,
    description: `Find fundis, salons, tutors, movers and other neighbours offering services in ${zoneName}. Call them directly on PataKaribu.`,
    path: "/services",
  });
}

export default async function ServicesPage() {
  const zone = await getActiveZone();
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

  return <MarketplaceClient initial={listingData} zoneName={zone?.name ?? "Rafiki"} title="Services" sub="Neighbours offering services near you, including fundis, salons, tutors, and movers. Call them directly." />;
}
