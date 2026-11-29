import { randomBytes } from "node:crypto";
import { desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { deals, housing, listings, products, wishlists, wishlistShares } from "@/db/schema";
import { getSessionUser } from "@/lib/session";

type Kind = "product" | "deal" | "listing" | "house";
interface Want { kind: Kind; id: number; price?: number }

export async function getMyWishlist() {
  const user = await getSessionUser();
  if (!user) return { ok: true as const, data: [] };
  const [row] = await db.select().from(wishlists).where(eq(wishlists.userId, user.id));
  return { ok: true as const, data: row?.items ?? [] };
}

function savedListingIds(items: unknown): Set<number> {
  if (!Array.isArray(items)) return new Set();
  const ids = items
    .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
    .filter((item) => item.kind === "listing")
    .map((item) => Number(item.id))
    .filter((id) => Number.isInteger(id) && id > 0);
  return new Set(ids);
}

async function syncListingLikes(before: unknown, after: unknown) {
  const oldIds = savedListingIds(before);
  const newIds = savedListingIds(after);
  const added = [...newIds].filter((id) => !oldIds.has(id));
  const removed = [...oldIds].filter((id) => !newIds.has(id));

  for (const id of added) {
    await db
      .update(listings)
      .set({ likeCount: sql`${listings.likeCount} + 1` })
      .where(eq(listings.id, id));
  }
  for (const id of removed) {
    await db
      .update(listings)
      .set({ likeCount: sql`greatest(0, ${listings.likeCount} - 1)` })
      .where(eq(listings.id, id));
  }
}

export async function putMyWishlist(items: unknown) {
  const user = await getSessionUser();
  if (!user) return { ok: true as const, synced: false };
  if (!Array.isArray(items)) return { ok: false as const, status: 400, error: "items must be an array" };
  const capped = items.slice(0, 300);

  const [existing] = await db.select().from(wishlists).where(eq(wishlists.userId, user.id));
  await syncListingLikes(existing?.items ?? [], capped);
  if (existing) {
    await db.update(wishlists).set({ items: capped, updatedAt: new Date() }).where(eq(wishlists.id, existing.id));
  } else {
    await db.insert(wishlists).values({ userId: user.id, items: capped });
  }
  return { ok: true as const, synced: true };
}

export async function createWishlistShare(rawItems: unknown[]) {
  const user = await getSessionUser();
  if (!user) return { ok: false as const, status: 401, error: "Sign in to share your wishlist." };
  if (rawItems.length === 0) return { ok: false as const, status: 400, error: "Pick an item to share." };

  const items = rawItems
    .filter((x): x is Record<string, unknown> => !!x && typeof x === "object")
    .map((x) => ({
      kind: String(x.kind ?? "product"),
      id: Number(x.id ?? 0),
      title: String(x.title ?? "Item").slice(0, 120),
      image: typeof x.image === "string" ? x.image.slice(0, 500) : undefined,
      price: Number(x.price ?? 0),
      subtitle: typeof x.subtitle === "string" ? x.subtitle.slice(0, 120) : undefined,
    }))
    .slice(0, 100);

  const token = randomBytes(16).toString("base64url");
  const [row] = await db
    .insert(wishlistShares)
    .values({ token, ownerUserId: user.id, items, createdAt: new Date() })
    .returning();

  return { ok: true as const, data: { token: row.token, url: `/share/${row.token}` } };
}

export async function listMyWishlistShares() {
  const user = await getSessionUser();
  if (!user) return { ok: true as const, data: [] };
  const rows = await db
    .select({ token: wishlistShares.token, createdAt: wishlistShares.createdAt })
    .from(wishlistShares)
    .where(eq(wishlistShares.ownerUserId, user.id))
    .orderBy(desc(wishlistShares.createdAt))
    .limit(10);
  return { ok: true as const, data: rows.map((r) => ({ token: r.token, url: `/share/${r.token}`, createdAt: r.createdAt.toISOString() })) };
}

export async function deleteMyWishlistShare(token?: string) {
  const user = await getSessionUser();
  if (!user) return { ok: false as const, status: 401, error: "Sign in first." };
  if (!token) return { ok: false as const, status: 400, error: "Share token required." };
  await db.delete(wishlistShares).where(eq(wishlistShares.token, token));
  return { ok: true as const };
}

export async function resolveWishlistStatus(itemsIn: unknown) {
  const wants = (Array.isArray(itemsIn) ? itemsIn : [])
    .filter((x): x is Want => {
      if (!x || typeof x !== "object") return false;
      const w = x as Partial<Want>;
      return (
        (w.kind === "product" || w.kind === "deal" || w.kind === "listing" || w.kind === "house") &&
        Number.isInteger(Number(w.id))
      );
    })
    .map((w) => ({ kind: w.kind, id: Number(w.id), price: Number(w.price) || 0 }))
    .slice(0, 300);

  const out: Record<string, { available: boolean; price?: number; reason?: string; endsAt?: string }> = {};
  const productIds = wants.filter((w) => w.kind === "product").map((w) => w.id);
  const dealIds = wants.filter((w) => w.kind === "deal").map((w) => w.id);
  const listingIds = wants.filter((w) => w.kind === "listing").map((w) => w.id);
  const houseIds = wants.filter((w) => w.kind === "house").map((w) => w.id);

  if (productIds.length > 0) {
    const rows = await db.select().from(products).where(inArray(products.id, productIds));
    const byId = new Map(rows.map((r) => [r.id, r]));
    for (const w of wants.filter((x) => x.kind === "product")) {
      const row = byId.get(w.id);
      if (!row || !row.isActive) out[`product:${w.id}`] = { available: false, reason: "No longer listed" };
      else if (row.stock <= 0) out[`product:${w.id}`] = { available: false, reason: "Out of stock" };
      else out[`product:${w.id}`] = { available: true, price: row.price !== w.price ? row.price : undefined };
    }
  }
  if (dealIds.length > 0) {
    const rows = await db.select().from(deals).where(inArray(deals.id, dealIds));
    const byId = new Map(rows.map((r) => [r.id, r]));
    const now = new Date();
    for (const w of wants.filter((x) => x.kind === "deal")) {
      const row = byId.get(w.id);
      if (!row || !row.isApproved || row.endsAt <= now) out[`deal:${w.id}`] = { available: false, reason: "Deal ended" };
      else if (row.sold >= row.stockLimit) out[`deal:${w.id}`] = { available: false, reason: "Deal sold out" };
      else out[`deal:${w.id}`] = { available: true, price: row.price !== w.price ? row.price : undefined, endsAt: row.endsAt.toISOString() };
    }
  }
  if (listingIds.length > 0) {
    const rows = await db.select().from(listings).where(inArray(listings.id, listingIds));
    const byId = new Map(rows.map((r) => [r.id, r]));
    for (const w of wants.filter((x) => x.kind === "listing")) {
      const row = byId.get(w.id);
      if (!row || !row.isActive) out[`listing:${w.id}`] = { available: false, reason: "No longer listed" };
      else if (row.isSold) out[`listing:${w.id}`] = { available: false, reason: "Already sold" };
      else out[`listing:${w.id}`] = { available: true, price: row.price !== w.price ? row.price : undefined };
    }
  }
  if (houseIds.length > 0) {
    const rows = await db.select().from(housing).where(inArray(housing.id, houseIds));
    const byId = new Map(rows.map((r) => [r.id, r]));
    for (const w of wants.filter((x) => x.kind === "house")) {
      const row = byId.get(w.id);
      if (!row) out[`house:${w.id}`] = { available: false, reason: "No longer listed" };
      else if (row.status === "rejected") out[`house:${w.id}`] = { available: false, reason: "Listing removed" };
      else out[`house:${w.id}`] = { available: true, price: row.rent !== w.price ? row.rent : undefined };
    }
  }
  return { ok: true as const, data: out };
}
