import type { Metadata } from "next";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { counties, zones } from "@/db/schema";
import { pageMetadata, privatePageMetadata } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [row] = await db
    .select({ name: zones.name, countyName: counties.name })
    .from(zones)
    .innerJoin(counties, eq(zones.countyId, counties.id))
    .where(and(eq(zones.slug, slug), eq(zones.isActive, true)))
    .limit(1)
    .$dynamic();

  if (!row) return privatePageMetadata("Zone not found");

  const zoneName = row.name ?? slug;
  return pageMetadata({
    title: `${zoneName} · ${row.countyName ?? "Kenya"}`,
    description: `Explore stores, deals, marketplace posts, services and houses in ${zoneName} on PataKaribu.`,
    path: `/zone/${encodeURIComponent(slug)}`,
  });
}

export default function ZoneLayout({ children }: { children: React.ReactNode }) {
  return children;
}
