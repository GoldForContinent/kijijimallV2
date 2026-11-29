import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { marketplaceCategories } from "@/db/schema";
import {
  categoryOptions,
  findCategoryByPath,
  type MarketplaceCategoryKind,
  type MarketplaceCategoryOption,
  type MarketplaceCategoryRow,
} from "@/lib/marketplace-taxonomy-core";

export type { MarketplaceCategoryOption, MarketplaceCategoryRow };

export async function getMarketplaceCategories(
  activeOnly = true
): Promise<MarketplaceCategoryRow[]> {
  const rows = activeOnly
    ? await db
        .select()
        .from(marketplaceCategories)
        .where(eq(marketplaceCategories.isActive, true))
        .orderBy(asc(marketplaceCategories.sortOrder), asc(marketplaceCategories.name))
    : await db
        .select()
        .from(marketplaceCategories)
        .orderBy(asc(marketplaceCategories.sortOrder), asc(marketplaceCategories.name));

  return rows.map((row) => ({
    id: row.id,
    parentId: row.parentId,
    kind: row.kind,
    name: row.name,
    slug: row.slug,
    description: row.description,
    icon: row.icon,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    attributes: row.attributes ?? [],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }));
}

export async function findCategoryPath(
  slugPath: string[]
): Promise<MarketplaceCategoryRow | null> {
  const rows = await getMarketplaceCategories(true);
  return findCategoryByPath(rows, slugPath);
}

export async function getCategoryOptions(
  kind?: MarketplaceCategoryKind
): Promise<MarketplaceCategoryOption[]> {
  return categoryOptions(await getMarketplaceCategories(true), kind);
}
