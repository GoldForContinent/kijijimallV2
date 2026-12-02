import type { BusinessGroup } from "@/db/schema";

/**
 * Storefront groups are the only trades that run shops with a cart and
 * delivery. Marketplace, services and housing have their own surfaces.
 *
 * This module is deliberately free of DB imports so client components can use
 * it without pulling `server-only` code into the browser bundle.
 */
export const STOREFRONT_GROUPS = ["shop", "food", "reorder", "pharmacy"] as const satisfies readonly BusinessGroup[];

export function isStorefrontGroup(group: string): boolean {
  return (STOREFRONT_GROUPS as readonly string[]).includes(group);
}
