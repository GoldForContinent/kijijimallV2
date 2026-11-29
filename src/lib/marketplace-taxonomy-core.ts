/**
 * Pure helpers for the admin-managed marketplace category tree.
 * No database or framework imports here so these rules stay easy to test.
 */

export type MarketplaceCategoryKind = "item" | "service";

export interface MarketplaceCategoryRow {
  id: number;
  parentId: number | null;
  kind: MarketplaceCategoryKind;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  sortOrder: number;
  isActive: boolean;
  attributes: string[];
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

export interface MarketplaceCategoryNode extends MarketplaceCategoryRow {
  children: MarketplaceCategoryNode[];
}

export interface MarketplaceCategoryOption {
  id: number;
  kind: MarketplaceCategoryKind;
  label: string;
  path: string[];
  isLeaf: boolean;
  attributes: string[];
}

function parentKey(parentId: number | null | undefined): number | null {
  return typeof parentId === "number" && Number.isFinite(parentId) ? parentId : null;
}

function sortRows(a: MarketplaceCategoryRow, b: MarketplaceCategoryRow): number {
  return a.sortOrder - b.sortOrder || a.name.localeCompare(b.name);
}

export function buildCategoryTree(rows: MarketplaceCategoryRow[]): MarketplaceCategoryNode[] {
  const byId = new Map<number, MarketplaceCategoryNode>(
    rows.map((row) => [row.id, { ...row, children: [] }]),
  );
  const roots: MarketplaceCategoryNode[] = [];

  for (const row of rows) {
    const node = byId.get(row.id);
    if (!node) continue;
    const parentId = parentKey(row.parentId);
    const parent = parentId === null ? undefined : byId.get(parentId);
    if (parent && parent.id !== row.id) parent.children.push(node);
    else roots.push(node);
  }

  const sortNodes = (nodes: MarketplaceCategoryNode[], seen: Set<number>) => {
    nodes.sort(sortRows);
    for (const node of nodes) {
      if (seen.has(node.id)) {
        node.children = [];
        continue;
      }
      const nextSeen = new Set(seen).add(node.id);
      sortNodes(node.children, nextSeen);
    }
  };
  sortNodes(roots, new Set());
  return roots;
}

/** Root-to-leaf rows for one category. Cycles are ignored. */
export function categoryPathById(
  rows: MarketplaceCategoryRow[],
  id: number
): MarketplaceCategoryRow[] {
  const byId = new Map(rows.map((row) => [row.id, row]));
  const path: MarketplaceCategoryRow[] = [];
  const seen = new Set<number>();
  let current = byId.get(id);

  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    path.unshift(current);
    const parentId = parentKey(current.parentId);
    current = parentId === null ? undefined : byId.get(parentId);
  }
  return path;
}

/** Includes the category itself and every descendant. */
export function descendantCategoryIds(
  rows: MarketplaceCategoryRow[],
  rootId: number
): number[] {
  const children = new Map<number, number[]>();
  for (const row of rows) {
    const parentId = parentKey(row.parentId);
    if (parentId === null) continue;
    const list = children.get(parentId) ?? [];
    list.push(row.id);
    children.set(parentId, list);
  }

  const out: number[] = [];
  const seen = new Set<number>([rootId]);
  const queue = [rootId];
  while (queue.length > 0) {
    const id = queue.shift();
    if (id === undefined) break;
    out.push(id);
    for (const childId of children.get(id) ?? []) {
      if (seen.has(childId)) continue;
      seen.add(childId);
      queue.push(childId);
    }
  }
  return out;
}

export function categoryHref(slugPath: string[]): string {
  const clean = slugPath
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => encodeURIComponent(part));
  return clean.length > 0 ? `/marketplace/category/${clean.join("/")}` : "/marketplace";
}

export function findCategoryByPath(
  rows: MarketplaceCategoryRow[],
  slugPath: string[]
): MarketplaceCategoryRow | null {
  if (slugPath.length === 0) return null;
  const children = new Map<number, MarketplaceCategoryRow[]>();
  const roots: MarketplaceCategoryRow[] = [];
  for (const row of rows) {
    const parentId = parentKey(row.parentId);
    if (parentId === null) roots.push(row);
    else {
      const list = children.get(parentId) ?? [];
      list.push(row);
      children.set(parentId, list);
    }
  }

  let matches = roots.filter((row) => row.slug === slugPath[0]);
  for (let i = 1; i < slugPath.length; i += 1) {
    const nextSlug = slugPath[i];
    matches = matches.flatMap((parent) =>
      (children.get(parent.id) ?? []).filter((row) => row.slug === nextSlug)
    );
    if (matches.length === 0) return null;
  }
  return matches[0] ?? null;
}

export function categoryOptions(
  rows: MarketplaceCategoryRow[],
  kind?: MarketplaceCategoryKind
): MarketplaceCategoryOption[] {
  const childIds = new Set(
    rows.map((row) => parentKey(row.parentId)).filter((id): id is number => id !== null)
  );
  return rows
    .filter((row) => (kind ? row.kind === kind : true))
    .map((row) => {
      const path = categoryPathById(rows, row.id).map((item) => item.name);
      return {
        id: row.id,
        kind: row.kind,
        label: path.join(" › "),
        path,
        isLeaf: !childIds.has(row.id),
        attributes: row.attributes,
      };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}

/** Boosted posts first, then the most liked, then the newest. */
export function isTrendingBoosted(row: {
  boosted?: boolean | null;
  boostExpiresAt?: Date | string | null;
  likeCount?: number | null;
}): boolean {
  if (!row.boosted) return false;
  if (!row.boostExpiresAt) return true;
  return new Date(row.boostExpiresAt).getTime() > Date.now();
}

export function trendingScore(row: {
  boosted?: boolean | null;
  boostExpiresAt?: Date | string | null;
  likeCount?: number | null;
  createdAt: Date | string;
}): number {
  const boost = isTrendingBoosted(row) ? 10_000_000 : 0;
  const likes = Math.max(0, Number(row.likeCount ?? 0)) * 1000;
  const age = Math.max(0, Date.now() - new Date(row.createdAt).getTime());
  return boost + likes - age / 3_600_000;
}
