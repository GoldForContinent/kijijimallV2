import "server-only";
import { and, desc, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { deals, products, stores } from "@/db/schema";
import type { DealItem } from "@/components/deals/DealCard";
import { getActiveZone } from "@/lib/zone";

export async function getActiveDeals() {
  const zone = await getActiveZone();
  if (!zone) return { zoneName: "Rafiki", zoneSlug: "rafiki", deals: [] as DealItem[] };

  const rows = await db
    .select({
      id: deals.id,
      productId: products.id,
      name: products.name,
      image: products.image,
      originalPrice: products.price,
      price: deals.price,
      stockLimit: deals.stockLimit,
      sold: deals.sold,
      endsAt: deals.endsAt,
      featured: deals.isFeatured,
      weight: stores.dealWeight,
      storeId: stores.id,
      storeSlug: stores.slug,
      storeName: stores.name,
      minOrder: stores.minOrder,
    })
    .from(deals)
    .innerJoin(products, eq(deals.productId, products.id))
    .innerJoin(stores, eq(deals.storeId, stores.id))
    .where(and(eq(deals.isApproved, true), gt(deals.endsAt, new Date()), eq(stores.zoneId, zone.id), eq(stores.isVerified, true), eq(stores.status, "approved")))
    .orderBy(desc(deals.endsAt));

  return {
    zoneName: zone.name,
    zoneSlug: zone.slug,
    deals: rows.map(
      (r): DealItem => ({
        ...r,
        endsAt: r.endsAt.toISOString(),
        image: r.image ?? undefined,
        weight: Math.min(1, Math.max(0, (r.weight ?? 100) / 100)),
        minOrder: r.minOrder ?? 1,
      })
    ),
  };
}
