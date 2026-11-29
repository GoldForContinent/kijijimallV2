import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { listings, marketplaceCategories } from "@/db/schema";
import { adminOk, auditAdminAction, type AdminUser } from "@/lib/adminApi";
import { descendantCategoryIds } from "@/lib/marketplace-taxonomy-core";
import { slugify } from "@/lib/utils";
import { getBoolean, getInt, getNumber, getString, optionalString } from "./validate";

const ok = () => adminOk();

function parseAttributes(value: unknown): string[] {
  const raw = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(",")
      : [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const name = item.trim().slice(0, 40);
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    out.push(name);
    if (out.length >= 12) break;
  }
  return out;
}

async function allCategoryRows() {
  return db.select().from(marketplaceCategories);
}

function categoryShape(row: typeof marketplaceCategories.$inferSelect) {
  return {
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
  };
}

export async function handleMarketplaceCategoryAdd(admin: AdminUser, body: Record<string, unknown>) {
  const name = getString(body, "name").trim().slice(0, 60);
  if (name.length < 2) return NextResponse.json({ ok: false, error: "Category name is too short" }, { status: 400 });

  const rows = await allCategoryRows();
  const slug = getString(body, "slug").trim() || slugify(name);
  if (!slug) return NextResponse.json({ ok: false, error: "Enter a valid category name" }, { status: 400 });
  if (rows.some((row) => row.slug === slug)) {
    return NextResponse.json({ ok: false, error: "That category URL is already taken" }, { status: 400 });
  }

  const rawParentId = getInt(body, "parentId", 0);
  const parentId = Number.isFinite(rawParentId) && rawParentId > 0 ? rawParentId : null;
  const parent = parentId ? rows.find((row) => row.id === parentId) : null;
  if (parentId && !parent) return NextResponse.json({ ok: false, error: "Parent category not found" }, { status: 404 });

  const requestedKind = getString(body, "kind") === "service" ? "service" : "item";
  const kind = parent ? parent.kind : requestedKind;
  const sortOrder = Math.trunc(getNumber(body, "sortOrder", rows.length + 1));

  const [category] = await db
    .insert(marketplaceCategories)
    .values({
      parentId,
      kind,
      name,
      slug,
      description: optionalString(body, "description", { maxLen: 240 }),
      icon: optionalString(body, "icon", { maxLen: 40 }),
      sortOrder: Number.isFinite(sortOrder) ? sortOrder : rows.length + 1,
      isActive: getBoolean(body, "isActive", true),
      attributes: parseAttributes(body.attributes),
    })
    .returning();

  await auditAdminAction(admin, "marketplaceCategoryAdd", "marketplace_category", category.id, {
    name,
    slug,
    parentId,
    kind,
  });
  return ok();
}

export async function handleMarketplaceCategoryUpdate(admin: AdminUser, body: Record<string, unknown>) {
  const id = getInt(body, "id");
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid category" }, { status: 400 });
  }
  const rows = await allCategoryRows();
  const current = rows.find((row) => row.id === id);
  if (!current) return NextResponse.json({ ok: false, error: "Category not found" }, { status: 404 });

  const name = getString(body, "name", current.name).trim().slice(0, 60) || current.name;
  if (name.length < 2) return NextResponse.json({ ok: false, error: "Category name is too short" }, { status: 400 });

  const rawParentId = body.parentId == null || body.parentId === "" ? 0 : getInt(body, "parentId", 0);
  const parentId = Number.isFinite(rawParentId) && rawParentId > 0 ? rawParentId : null;
  if (parentId === id) return NextResponse.json({ ok: false, error: "A category cannot contain itself" }, { status: 400 });
  const descendantIds = descendantCategoryIds(rows.map(categoryShape), id);
  if (parentId && descendantIds.includes(parentId)) {
    return NextResponse.json({ ok: false, error: "Move this category to a non-descendant parent" }, { status: 400 });
  }
  const parent = parentId ? rows.find((row) => row.id === parentId) : null;
  if (parentId && !parent) return NextResponse.json({ ok: false, error: "Parent category not found" }, { status: 404 });

  const slug = getString(body, "slug", current.slug).trim() || slugify(name);
  if (rows.some((row) => row.slug === slug && row.id !== id)) {
    return NextResponse.json({ ok: false, error: "That category URL is already taken" }, { status: 400 });
  }

  const requestedKind = getString(body, "kind", current.kind) === "service" ? "service" : "item";
  const kind = parent ? parent.kind : requestedKind;
  const sortOrder = getNumber(body, "sortOrder", current.sortOrder);

  await db
    .update(marketplaceCategories)
    .set({
      parentId,
      kind,
      name,
      slug,
      description: optionalString(body, "description", { maxLen: 240 }),
      icon: optionalString(body, "icon", { maxLen: 40 }),
      sortOrder: Number.isFinite(sortOrder) ? Math.trunc(sortOrder) : current.sortOrder,
      attributes: parseAttributes(body.attributes),
      updatedAt: new Date(),
    })
    .where(eq(marketplaceCategories.id, id));

  await auditAdminAction(admin, "marketplaceCategoryUpdate", "marketplace_category", id, { name, slug, parentId, kind });
  return ok();
}

export async function handleMarketplaceCategoryToggle(admin: AdminUser, body: Record<string, unknown>) {
  const id = getInt(body, "id");
  const [row] = await db.select().from(marketplaceCategories).where(eq(marketplaceCategories.id, id));
  if (!row) return NextResponse.json({ ok: false, error: "Category not found" }, { status: 404 });
  const isActive = !row.isActive;
  await db
    .update(marketplaceCategories)
    .set({ isActive, updatedAt: new Date() })
    .where(eq(marketplaceCategories.id, id));
  await auditAdminAction(admin, "marketplaceCategoryToggle", "marketplace_category", id, { isActive });
  return ok();
}

export async function handleListingBoost(admin: AdminUser, body: Record<string, unknown>) {
  const id = getInt(body, "id");
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid listing" }, { status: 400 });
  }
  const [row] = await db.select().from(listings).where(eq(listings.id, id));
  if (!row) return NextResponse.json({ ok: false, error: "Listing not found" }, { status: 404 });

  const boosted = getBoolean(body, "boosted", !row.boosted);
  const days = Math.min(30, Math.max(1, Math.trunc(getNumber(body, "days", 3))));
  const boostExpiresAt = boosted ? new Date(Date.now() + days * 24 * 60 * 60 * 1000) : null;
  await db
    .update(listings)
    .set({ boosted, boostExpiresAt })
    .where(eq(listings.id, id));

  await auditAdminAction(admin, "listingBoost", "listing", id, { boosted, days, boostExpiresAt });
  return ok();
}
