/* ==========================================================================
   Two-level shop sections.

   A store section is either a top-level aisle or a shelf inside one aisle
   ("Drinks" → "Spirits"). The platform keeps the tree two levels deep for now:
   deeper nesting adds navigation cost without making a duka easier to shop.

   Starter categories stay a flat string list in the admin so existing rows keep
   working. A starter can describe a shelf with a prefix, e.g. "Drinks > Wines".
   ========================================================================== */

export interface StarterCategoryRow {
  name: string;
  parentName: string | null;
  sortOrder: number;
}

/** Expand admin-authored starter strings into ordered aisle/shelf rows. */
export function expandStarterCategories(starters: string[] | null | undefined): StarterCategoryRow[] {
  const rows: StarterCategoryRow[] = [];
  const rootOrder = new Map<string, number>();
  const childOrder = new Map<string, number>();

  const clean = (value: string) => value.trim().replace(/\s+/g, " ").slice(0, 60);

  for (const raw of starters ?? []) {
    if (typeof raw !== "string") continue;
    const parts = raw
      .split(">")
      .map(clean)
      .filter(Boolean);
    if (parts.length === 0) continue;

    const parentName = parts.length > 1 ? parts[0] : null;
    const name = parts.length > 1 ? parts.slice(1).join(" > ") : parts[0];
    if (!name) continue;

    if (parentName) {
      if (!rootOrder.has(parentName)) {
        rootOrder.set(parentName, rootOrder.size + 1);
        rows.push({ name: parentName, parentName: null, sortOrder: rootOrder.get(parentName)! });
      }
      const key = `${parentName}>${name}`;
      if (childOrder.has(key)) continue;
      childOrder.set(key, childOrder.size + 1);
      rows.push({ name, parentName, sortOrder: childOrder.get(key)! });
    } else {
      if (rootOrder.has(name)) continue;
      rootOrder.set(name, rootOrder.size + 1);
      rows.push({ name, parentName: null, sortOrder: rootOrder.get(name)! });
    }
  }

  return rows;
}

export interface CategoryNode {
  id: number;
  name: string;
  parentId?: number | null;
  sortOrder?: number;
}

/** Top-level aisles, in display order. */
export function rootCategories<T extends CategoryNode>(categories: T[]): T[] {
  return categories.filter((c) => !c.parentId);
}

/** Shelves inside one aisle, in display order. */
export function childCategories<T extends CategoryNode>(categories: T[], parentId: number): T[] {
  return categories.filter((c) => c.parentId === parentId);
}

/** Resolve the aisle a product belongs to, whether it sits on the aisle or a shelf. */
export function rootIdFor(categories: CategoryNode[], categoryId: number | null | undefined): number | null {
  if (!categoryId) return null;
  const byId = new Map(categories.map((c) => [c.id, c]));
  const category = byId.get(categoryId);
  if (!category) return null;
  return category.parentId ?? category.id;
}

/** Label a category for a flat select: `Aisle — Shelf` for shelves. */
export function categoryOptionLabel(categories: CategoryNode[], category: CategoryNode): string {
  if (!category.parentId) return category.name;
  const parent = categories.find((c) => c.id === category.parentId);
  return parent ? `${parent.name} — ${category.name}` : category.name;
}
