import type { MetadataRoute } from "next";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { counties, housing, listings, marketplaceCategories, products, stores, zones } from "@/db/schema";
import { categoryHref, categoryPathById, type MarketplaceCategoryRow } from "@/lib/marketplace-taxonomy-core";
import { siteUrl } from "@/lib/seo";

export const revalidate = 3600;

type SitemapEntry = MetadataRoute.Sitemap[number];

const STATIC_LASTMOD = new Date("2026-11-29T00:00:00.000Z");

function page(
  path: string,
  lastModified: Date,
  changeFrequency: SitemapEntry["changeFrequency"],
  priority: number,
): SitemapEntry {
  return { url: siteUrl(path), lastModified, changeFrequency, priority };
}

function staticPages(): MetadataRoute.Sitemap {
  return [
    page("/", STATIC_LASTMOD, "daily", 1),
    page("/stores", STATIC_LASTMOD, "daily", 0.8),
    page("/deals", STATIC_LASTMOD, "daily", 0.8),
    page("/marketplace", STATIC_LASTMOD, "daily", 0.8),
    page("/housing", STATIC_LASTMOD, "daily", 0.8),
    page("/catalogue", STATIC_LASTMOD, "monthly", 0.6),
    page("/about-patakaribu", STATIC_LASTMOD, "monthly", 0.5),
    page("/privacy", STATIC_LASTMOD, "monthly", 0.3),
  ];
}

/** Keep one URL per path even if overlapping queries ever return duplicates. */
function unique(entries: MetadataRoute.Sitemap): MetadataRoute.Sitemap {
  const seen = new Set<string>();
  return entries.filter((entry) => {
    if (seen.has(entry.url)) return false;
    seen.add(entry.url);
    return true;
  });
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = staticPages();

  try {
    const [zoneRows, storeRows, productRows, listingRows, houseRows, categoryRows] = await Promise.all([
      db
        .select({ slug: zones.slug, createdAt: zones.createdAt, countyCode: counties.code })
        .from(zones)
        .innerJoin(counties, eq(zones.countyId, counties.id))
        .where(eq(zones.isActive, true)),
      db
        .select({ slug: stores.slug, createdAt: stores.createdAt })
        .from(stores)
        .where(and(eq(stores.status, "approved"), eq(stores.isVerified, true))),
      db
        .select({ storeSlug: stores.slug, id: products.id, createdAt: products.createdAt })
        .from(products)
        .innerJoin(stores, eq(products.storeId, stores.id))
        .where(and(eq(products.isActive, true), eq(stores.status, "approved"), eq(stores.isVerified, true))),
      db
        .select({ id: listings.id, kind: listings.kind, createdAt: listings.createdAt })
        .from(listings)
        .where(eq(listings.isActive, true)),
      db
        .select({ id: housing.id, createdAt: housing.createdAt })
        .from(housing)
        .where(eq(housing.status, "verified")),
      db.select().from(marketplaceCategories).where(eq(marketplaceCategories.isActive, true)),
    ]);

    const categoryMap = new Map<number, MarketplaceCategoryRow>();
    for (const row of categoryRows) {
      categoryMap.set(row.id, {
        id: row.id,
        parentId: row.parentId,
        kind: row.kind as "item" | "service",
        name: row.name,
        slug: row.slug,
        description: row.description,
        icon: row.icon,
        sortOrder: row.sortOrder,
        isActive: row.isActive,
        attributes: row.attributes ?? [],
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      });
    }
    const categoryEntries = categoryRows.map((row) => {
      const path = categoryPathById([...categoryMap.values()], row.id);
      return page(
        categoryHref(path.map((item) => item.slug)),
        row.updatedAt ?? row.createdAt,
        "weekly",
        0.7,
      );
    });

    /* Only counties that actually have an active zone get a discovery page. */
    const countyDates = new Map<string, Date>();
    for (const row of zoneRows) {
      if (!row.countyCode) continue;
      const code = row.countyCode.toLowerCase();
      const existing = countyDates.get(code);
      if (!existing || row.createdAt > existing) countyDates.set(code, row.createdAt);
    }

    return unique([
      ...base,
      ...categoryEntries,
      ...Array.from(countyDates, ([code, lastModified]) =>
        page(`/county/${encodeURIComponent(code)}`, lastModified, "weekly", 0.7),
      ),
      ...zoneRows.map((row) =>
        page(`/zone/${encodeURIComponent(row.slug)}`, row.createdAt, "weekly", 0.7),
      ),
      ...storeRows.flatMap((row) => [
        page(`/store/${encodeURIComponent(row.slug)}`, row.createdAt, "weekly", 0.7),
        page(
          `/store/${encodeURIComponent(row.slug)}/reviews`,
          row.createdAt,
          "monthly",
          0.4,
        ),
      ]),
      ...productRows.map((row) =>
        page(
          `/store/${encodeURIComponent(row.storeSlug)}/product/${row.id}`,
          row.createdAt,
          "daily",
          0.5,
        ),
      ),
      ...listingRows.map((row) =>
        page(
          row.kind === "service" ? `/services/${row.id}` : `/marketplace/${row.id}`,
          row.createdAt,
          "daily",
          0.5,
        ),
      ),
      ...houseRows.map((row) => page(`/housing/${row.id}`, row.createdAt, "daily", 0.5)),
    ]);
  } catch (err) {
    /* A pooler blip must not take the sitemap offline. */
    console.warn("[sitemap] db unavailable, using static pages:", (err as Error).message);
    return base;
  }
}
