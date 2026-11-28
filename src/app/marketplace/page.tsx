import { db } from "@/db";
import { listings, zones } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { MarketplaceClient } from "@/components/community/Community";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "Marketplace near you",
  description:
    "Browse active marketplace posts from neighbours in your PataKaribu zone, including farm produce, livestock and household finds.",
  path: "/marketplace",
});

export default async function MarketplacePage() {
  const zone = (await db.select().from(zones).where(eq(zones.isActive, true)).limit(1))[0];
  const PAGE_SIZE = 12;
  const rows = await db
    .select()
    .from(listings)
    .where(and(eq(listings.isActive, true), eq(listings.zoneId, zone?.id ?? 1), eq(listings.kind, "item")))
    .orderBy(desc(listings.createdAt))
    .limit(PAGE_SIZE + 1)
    .$dynamic();

  const hasMore = rows.length > PAGE_SIZE;
  const visible = hasMore ? rows.slice(0, PAGE_SIZE) : rows;
  const listingData = visible.map((r) => ({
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

  return (
    <MarketplaceClient
      initial={listingData}
      zoneName={zone?.name ?? "Rafiki"}
      zoneId={zone?.id ?? 1}
      hasMore={hasMore}
      pageSize={PAGE_SIZE}
    />
  );
}
