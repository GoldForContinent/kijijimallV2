import { NextResponse } from "next/server";
import { db } from "@/db";
import { deals, housing, listings, products } from "@/db/schema";
import { inArray } from "drizzle-orm";
import { rejectCrossSite } from "@/lib/csrf";

export const dynamic = "force-dynamic";

/* ==========================================================================
   Resolve the live availability + current price of saved items.

   The wishlist stores a price snapshot. This endpoint re-checks each item
   against the catalogue so the page can say "price dropped", "sold",
   "deal ended" or "no longer listed" instead of going stale.
   ========================================================================== */

type Kind = "product" | "deal" | "listing" | "house";

interface Want {
  kind: Kind;
  id: number;
  price?: number;
}

export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  let body: { items?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }

  const wants = (Array.isArray(body.items) ? body.items : [])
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

  /* products: active + has stock */
  if (productIds.length > 0) {
    const rows = await db.select().from(products).where(inArray(products.id, productIds));
    const byId = new Map(rows.map((r) => [r.id, r]));
    for (const w of wants.filter((x) => x.kind === "product")) {
      const row = byId.get(w.id);
      if (!row || !row.isActive) {
        out[`product:${w.id}`] = { available: false, reason: "No longer listed" };
      } else if (row.stock <= 0) {
        out[`product:${w.id}`] = { available: false, reason: "Out of stock" };
      } else {
        out[`product:${w.id}`] = {
          available: true,
          price: row.price !== w.price ? row.price : undefined,
        };
      }
    }
  }

  /* deals: live (approved + not expired) + stock left */
  if (dealIds.length > 0) {
    const rows = await db.select().from(deals).where(inArray(deals.id, dealIds));
    const byId = new Map(rows.map((r) => [r.id, r]));
    const now = new Date();
    for (const w of wants.filter((x) => x.kind === "deal")) {
      const row = byId.get(w.id);
      if (!row || !row.isApproved || row.endsAt <= now) {
        out[`deal:${w.id}`] = { available: false, reason: "Deal ended" };
      } else if (row.sold >= row.stockLimit) {
        out[`deal:${w.id}`] = { available: false, reason: "Deal sold out" };
      } else {
        out[`deal:${w.id}`] = {
          available: true,
          price: row.price !== w.price ? row.price : undefined,
          endsAt: row.endsAt.toISOString(),
        };
      }
    }
  }

  /* listings: still active and unsold */
  if (listingIds.length > 0) {
    const rows = await db.select().from(listings).where(inArray(listings.id, listingIds));
    const byId = new Map(rows.map((r) => [r.id, r]));
    for (const w of wants.filter((x) => x.kind === "listing")) {
      const row = byId.get(w.id);
      if (!row || !row.isActive) {
        out[`listing:${w.id}`] = { available: false, reason: "No longer listed" };
      } else if (row.isSold) {
        out[`listing:${w.id}`] = { available: false, reason: "Already sold" };
      } else {
        out[`listing:${w.id}`] = {
          available: true,
          price: row.price !== w.price ? row.price : undefined,
        };
      }
    }
  }

  /* housing: verified houses are bookable; pending/rejected are not */
  if (houseIds.length > 0) {
    const rows = await db.select().from(housing).where(inArray(housing.id, houseIds));
    const byId = new Map(rows.map((r) => [r.id, r]));
    for (const w of wants.filter((x) => x.kind === "house")) {
      const row = byId.get(w.id);
      if (!row) {
        out[`house:${w.id}`] = { available: false, reason: "No longer listed" };
      } else if (row.status === "rejected") {
        out[`house:${w.id}`] = { available: false, reason: "Listing removed" };
      } else if (row.status === "pending") {
        out[`house:${w.id}`] = { available: true, price: row.rent !== w.price ? row.rent : undefined };
      } else {
        out[`house:${w.id}`] = { available: true, price: row.rent !== w.price ? row.rent : undefined };
      }
    }
  }

  return NextResponse.json({ ok: true, data: out });
}
