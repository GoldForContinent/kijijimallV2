import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { db } from "@/db";
import { zones } from "@/db/schema";

export const ZONE_COOKIE = "km_zone_slug";

/**
 * Resolve the zone chosen in the header. The cookie is set client-side when a
 * shopper picks a zone; Server Components read it here so every content query
 * can be filtered before HTML is sent. Falls back to the first active zone.
 */
export async function getActiveZone() {
  const slug = (await cookies()).get(ZONE_COOKIE)?.value?.trim();
  if (slug) {
    const [selected] = await db
      .select()
      .from(zones)
      .where(and(eq(zones.slug, slug), eq(zones.isActive, true)))
      .limit(1);
    if (selected) return selected;
  }

  const [fallback] = await db
    .select()
    .from(zones)
    .where(eq(zones.isActive, true))
    .orderBy(asc(zones.id))
    .limit(1);
  return fallback ?? null;
}
