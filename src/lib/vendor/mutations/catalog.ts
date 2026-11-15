import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { deals, products, storeCategories, stores } from "@/db/schema";
import { vendorFeeFor } from "./helpers";

const ok = () => NextResponse.json({ ok: true });
type Store = typeof stores.$inferSelect;

export async function handleVendorCatalogAction(action: string, store: Store, body: Record<string, unknown>) {
  switch (action) {
    case "productAdd": {
      const name = String(body.name ?? "").trim();
      const price = Number(body.price);
      if (name.length < 2 || !Number.isFinite(price) || price <= 0)
        return NextResponse.json({ ok: false, error: "Give the product a name and a price." }, { status: 400 });
      const platformFee = vendorFeeFor(store, price);
      const basePrice = Math.round(price - platformFee);
      const [p] = await db
        .insert(products)
        .values({
          storeId: store.id,
          categoryId: body.categoryId ? Number(body.categoryId) : null,
          name,
          description: typeof body.description === "string" && body.description.trim() ? body.description.trim() : null,
          price: Math.round(price),
          basePrice,
          platformFee,
          stock: Math.max(1, Number(body.stock) || 10),
          options: Array.isArray(body.options) ? body.options : null,
          image: null,
        })
        .returning();
      void p;
      return ok();
    }
    case "productStock": {
      const pid = Number(body.productId);
      const [prod] = await db.select().from(products).where(eq(products.id, pid));
      if (!prod || prod.storeId !== store.id) return NextResponse.json({ ok: false, error: "Product not found" }, { status: 404 });
      const level = body.level !== undefined ? Math.max(0, Number(body.level) || 0) : null;
      await db
        .update(products)
        .set({ stock: level !== null ? level : body.out ? 0 : 50 })
        .where(eq(products.id, pid));
      return ok();
    }
    case "productPrice": {
      const pid = Number(body.productId);
      const price = Number(body.price);
      const [prod] = await db.select().from(products).where(eq(products.id, pid));
      if (!prod || prod.storeId !== store.id) return NextResponse.json({ ok: false, error: "Product not found" }, { status: 404 });
      if (!Number.isFinite(price) || price <= 0) return NextResponse.json({ ok: false, error: "Invalid price" }, { status: 400 });
      const platformFee = vendorFeeFor(store, price);
      const basePrice = Math.round(price - platformFee);
      await db
        .update(products)
        .set({ price: Math.round(price), basePrice, platformFee })
        .where(eq(products.id, pid));
      return ok();
    }
    /* ---------- bulk price edit (shop dashboard) ---------- */
    case "productPriceBulk": {
      const edits = Array.isArray(body.edits) ? (body.edits as { productId: number; price: number }[]) : [];
      if (edits.length === 0) return NextResponse.json({ ok: false, error: "Nothing to update" }, { status: 400 });
      for (const e of edits) {
        const p = Number(e.price);
        if (!Number.isFinite(p) || p <= 0) continue;
        const platformFee = vendorFeeFor(store, p);
        const basePrice = Math.round(p - platformFee);
        await db
          .update(products)
          .set({ price: Math.round(p), basePrice, platformFee })
          .where(and(eq(products.id, Number(e.productId)), eq(products.storeId, store.id)));
      }
      return ok();
    }
    /* ---------- product details / edit (shop + menu) ---------- */
    case "productUpdate": {
      const pid = Number(body.productId);
      const [prod] = await db.select().from(products).where(eq(products.id, pid));
      if (!prod || prod.storeId !== store.id)
        return NextResponse.json({ ok: false, error: "Product not found" }, { status: 404 });
      const patch: Partial<typeof products.$inferInsert> = {};
      if (typeof body.name === "string" && body.name.trim().length >= 2) patch.name = body.name.trim();
      if (body.description !== undefined)
        patch.description = typeof body.description === "string" ? body.description : null;
      if (body.price !== undefined) {
        const p = Number(body.price);
        if (Number.isFinite(p) && p > 0) {
          patch.price = Math.round(p);
          patch.platformFee = vendorFeeFor(store, p);
          patch.basePrice = Math.round(p - patch.platformFee);
        }
      }
      if (body.stock !== undefined) patch.stock = Math.max(0, Number(body.stock) || 0);
      if (body.categoryId !== undefined) patch.categoryId = body.categoryId ? Number(body.categoryId) : null;
      if (body.isActive !== undefined) patch.isActive = !!body.isActive;
      if (body.options !== undefined)
        patch.options = Array.isArray(body.options)
          ? (body.options as NonNullable<typeof products.$inferInsert["options"]>)
          : null;
      if (Object.keys(patch).length === 0) return ok();
      await db.update(products).set(patch).where(eq(products.id, pid));
      return ok();
    }
    case "productDelete": {
      const pid = Number(body.productId);
      const [prod] = await db.select().from(products).where(eq(products.id, pid));
      if (!prod || prod.storeId !== store.id)
        return NextResponse.json({ ok: false, error: "Product not found" }, { status: 404 });
      /* soft delete — keeps past order history intact */
      await db.update(products).set({ isActive: false }).where(eq(products.id, pid));
      return ok();
    }
    /* ---------- categories (shop sections and menu courses) ---------- */
    case "categoryAdd": {
      const name = String(body.name ?? "").trim();
      if (name.length < 2) return NextResponse.json({ ok: false, error: "Give the section a name." }, { status: 400 });
      const existing = await db.select().from(storeCategories).where(eq(storeCategories.storeId, store.id));
      await db.insert(storeCategories).values({
        storeId: store.id,
        name,
        sortOrder: existing.length + 1,
      });
      return ok();
    }
    case "categoryRename": {
      const cid = Number(body.categoryId);
      const name = String(body.name ?? "").trim();
      if (name.length < 2) return NextResponse.json({ ok: false, error: "Name too short" }, { status: 400 });
      const [cat] = await db.select().from(storeCategories).where(eq(storeCategories.id, cid));
      if (!cat || cat.storeId !== store.id)
        return NextResponse.json({ ok: false, error: "Section not found" }, { status: 404 });
      await db.update(storeCategories).set({ name }).where(eq(storeCategories.id, cid));
      return ok();
    }
    case "categoryDelete": {
      const cid = Number(body.categoryId);
      const [cat] = await db.select().from(storeCategories).where(eq(storeCategories.id, cid));
      if (!cat || cat.storeId !== store.id)
        return NextResponse.json({ ok: false, error: "Section not found" }, { status: 404 });
      await db.update(products).set({ categoryId: null }).where(eq(products.categoryId, cid));
      await db.delete(storeCategories).where(eq(storeCategories.id, cid));
      return ok();
    }
    case "categoryMove": {
      const cid = Number(body.categoryId);
      const dir = body.direction === "up" ? -1 : 1;
      const [cat] = await db.select().from(storeCategories).where(eq(storeCategories.id, cid));
      if (!cat || cat.storeId !== store.id)
        return NextResponse.json({ ok: false, error: "Section not found" }, { status: 404 });
      const siblings = await db
        .select()
        .from(storeCategories)
        .where(eq(storeCategories.storeId, store.id))
        .orderBy(asc(storeCategories.sortOrder), asc(storeCategories.id));
      const idx = siblings.findIndex((c) => c.id === cid);
      const swapWith = siblings[idx + dir];
      if (!swapWith) return ok();
      await db.update(storeCategories).set({ sortOrder: swapWith.sortOrder }).where(eq(storeCategories.id, cat.id));
      await db.update(storeCategories).set({ sortOrder: cat.sortOrder }).where(eq(storeCategories.id, swapWith.id));
      return ok();
    }
    case "dealAdd": {
      const pid = Number(body.productId);
      const price = Number(body.price);
      const [prod] = await db.select().from(products).where(eq(products.id, pid));
      if (!prod || prod.storeId !== store.id) return NextResponse.json({ ok: false, error: "Product not found" }, { status: 404 });
      if (!Number.isFinite(price) || price <= 0 || price >= prod.price)
        return NextResponse.json({ ok: false, error: "Deal price must be below the normal price." }, { status: 400 });
      await db.insert(deals).values({
        productId: pid,
        storeId: store.id,
        price: Math.round(price),
        stockLimit: Math.max(1, Number(body.stockLimit) || 10),
        sold: 0,
        endsAt: new Date(Date.now() + (Number(body.hours) || 24) * 3600_000),
        isApproved: true,
      });
      return ok();
    }
    default:
      return null;
  }
}
