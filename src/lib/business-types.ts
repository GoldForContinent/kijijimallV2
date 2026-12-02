import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { businessTypes, type BusinessGroup, type FlowType } from "@/db/schema";
import { GROUPS } from "@/lib/catalogue";

/**
 * The customer-facing shape of a business type. Homepage, Stores, signup and
 * the admin all read the same `business_types` rows; this is just the shared
 * view model that crosses the server/client boundary.
 */
export interface BusinessTypeView {
  id: number;
  name: string;
  slug: string;
  icon: string;
  group: BusinessGroup;
  flowType: FlowType;
  blurb: string | null;
  sortOrder: number;
  starterCategories: string[];
}

export interface BusinessGroupCount {
  key: BusinessGroup;
  label: string;
  /** active business types in this group */
  types: number;
  /** verified stores in the current zone that belong to this group */
  stores: number;
}

/** Groups that actually run storefronts; marketplace, services and housing
    trades have their own surfaces and are not part of the Stores directory. */
export const STOREFRONT_GROUPS: readonly BusinessGroup[] = ["shop", "food", "reorder", "pharmacy"];

export function isStorefrontGroup(group: string): boolean {
  return (STOREFRONT_GROUPS as readonly string[]).includes(group);
}

export async function getActiveBusinessTypes(): Promise<BusinessTypeView[]> {
  const rows = await db
    .select()
    .from(businessTypes)
    .where(eq(businessTypes.isActive, true))
    .orderBy(asc(businessTypes.sortOrder), asc(businessTypes.name));

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    icon: row.icon,
    group: row.group,
    flowType: row.flowType,
    blurb: row.blurb,
    sortOrder: row.sortOrder,
    starterCategories: row.starterCategories ?? [],
  }));
}

/** Pure helper so the homepage and any future gateway can share group counts. */
export function buildBusinessGroupCounts(
  types: BusinessTypeView[],
  stores: ReadonlyArray<{ typeSlug: string }>,
): BusinessGroupCount[] {
  return GROUPS.map((group) => {
    const inGroup = types.filter((type) => type.group === group.key);
    const slugs = new Set(inGroup.map((type) => type.slug));
    return {
      key: group.key,
      label: group.label,
      types: inGroup.length,
      stores: stores.filter((store) => slugs.has(store.typeSlug)).length,
    };
  }).filter((group) => group.types > 0);
}
