import { NextResponse } from "next/server";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import { deals, products, storeCategories, stores } from "@/db/schema";
import { vendorFeeFor } from "./helpers";
import { getBoolean, getInt, getNumber, getString, getTrimmedString } from "./validate";

const ok = () => NextResponse.json({ ok: true });
type Store = typeof stores.$inferSelect;

export async function handleVendorCatalogAction(action: string, store: Store, body: Record<string, unknown>) {
  switch (action) {
    case "productAdd": {
      const name = getTrimmedString(body, "name");
      const price = getNumber(body, "price");
      if (name.length < 2 || !Number.isFinite(price) || price <= 0)
        return NextResponse.json({ ok: false, error: "Give the product a name and a price." }, { status: 400 });
      const platformFee = vendorFeeFor(store, price);
      const basePrice = Math.round(price - platformFee);
      const categoryId = body.categoryId ? getInt(body, "categoryId") : null;
      const description = typeof body.description === "string" && body.description.trim() ? body.description.trim() : null;
      const stock = Math.max(1, getInt(body, "stock", 10) || 10);
      const options = Array.isArray(body.options) ? body.options : null;
      await db
        .insert(products)
        .values({
          storeId: store.id,
          categoryId: categoryId || null,
          name,
          description,
          price: Math.round(price),
          basePrice,
          platformFee,
          stock,
          options,
          image: null,
        })
        .returning();
      return ok();
    }
    case "productStock": {
      const pid = getInt(body, "productId");
      const [prod] = await db.select().from(products).where(eq(products.id, pid));
      if (!prod || prod.storeId !== store.id) return NextResponse.json({ ok: false, error: "Product not found" }, { status: 404 });
      const level = body.level !== undefined ? Math.max(0, getInt(body, "level", 0) || 0) : null;
      await db
        .update(products)
        .set({ stock: level !== null ? level : body.out ? 0 : 50 })
        .where(eq(products.id, pid));
      return ok();
    }
    case "productPrice": {
      const pid = getInt(body, "productId");
      const price = getNumber(body, "price");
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
      const editsRaw = Array.isArray(body.edits) ? (body.edits as unknown[]) : [];
      const edits = editsRaw
        .map((e) => {
          if (!e || typeof e !== "object") return null;
          const rec = e as Record<string, unknown>;
          return { productId: getInt(rec, "productId"), price: getNumber(rec, "price") };
        })
        .filter((e): e is { productId: number; price: number } => !!e);
      if (edits.length === 0) return NextResponse.json({ ok: false, error: "Nothing to update" }, { status: 400 });
      for (const e of edits) {
        const p = e.price;
        if (!Number.isFinite(p) || p <= 0) continue;
        const platformFee = vendorFeeFor(store, p);
        const basePrice = Math.round(p - platformFee);
        await db
          .update(products)
          .set({ price: Math.round(p), basePrice, platformFee })
          .where(and(eq(products.id, e.productId), eq(products.storeId, store.id)));
      }
      return ok();
    }
    /* ---------- product details / edit (shop + menu) ---------- */
    case "productUpdate": {
      const pid = getInt(body, "productId");
      const [prod] = await db.select().from(products).where(eq(products.id, pid));
      if (!prod || prod.storeId !== store.id)
        return NextResponse.json({ ok: false, error: "Product not found" }, { status: 404 });
      const patch: Partial<typeof products.$inferInsert> = {};
      if (typeof body.name === "string" && body.name.trim().length >= 2) patch.name = body.name.trim();
      if (body.description !== undefined)
        patch.description = typeof body.description === "string" ? body.description : null;
      if (body.price !== undefined) {
        const p = getNumber(body, "price");
        if (Number.isFinite(p) && p > 0) {
          patch.price = Math.round(p);
          patch.platformFee = vendorFeeFor(store, p);
          patch.basePrice = Math.round(p - patch.platformFee);
        }
      }
      if (body.stock !== undefined) patch.stock = Math.max(0, getInt(body, "stock", 0) || 0);
      if (body.categoryId !== undefined) patch.categoryId = body.categoryId ? getInt(body, "categoryId") : null;
      if (body.isActive !== undefined) patch.isActive = getBoolean(body, "isActive");
      if (body.options !== undefined)
        patch.options = Array.isArray(body.options)
          ? (body.options as NonNullable<typeof products.$inferInsert["options"]>)
          : null;
      if (Object.keys(patch).length === 0) return ok();
      await db.update(products).set(patch).where(eq(products.id, pid));
      return ok();
    }
    case "productDelete": {
      const pid = getInt(body, "productId");
      const [prod] = await db.select().from(products).where(eq(products.id, pid));
      if (!prod || prod.storeId !== store.id)
        return NextResponse.json({ ok: false, error: "Product not found" }, { status: 404 });
      /* soft delete — keeps past order history intact */
      await db.update(products).set({ isActive: false }).where(eq(products.id, pid));
      return ok();
    }
    /* ---------- categories (shop sections and menu courses) ---------- */
    case "categoryAdd": {
      const name = getTrimmedString(body, "name");
      if (name.length < 2) return NextResponse.json({ ok: false, error: "Give the section a name." }, { status: 400 });

      /* A section can be a top-level aisle or a shelf inside one aisle. */
      let parentId: number | null = null;
      if (body.parentId !== undefined && body.parentId !== null && body.parentId !== 0) {
        const pid = getInt(body, "parentId");
        const [parent] = await db
          .select()
          .from(storeCategories)
          .where(and(eq(storeCategories.id, pid), eq(storeCategories.storeId, store.id)));
        if (!parent)
          return NextResponse.json({ ok: false, error: "Parent section not found" }, { status: 404 });
        if (parent.parentId)
          return NextResponse.json(
            { ok: false, error: "Sections can only sit two levels deep." },
            { status: 400 }
          );
        parentId = parent.id;
      }

      const existing = await db
        .select()
        .from(storeCategories)
        .where(
          and(
            eq(storeCategories.storeId, store.id),
            parentId ? eq(storeCategories.parentId, parentId) : isNull(storeCategories.parentId)
          )
        );
      await db.insert(storeCategories).values({
        storeId: store.id,
        parentId,
        name,
        sortOrder: existing.length + 1,
      });
      return ok();
    }
    case "categoryRename": {
      const cid = getInt(body, "categoryId");
      const name = getTrimmedString(body, "name");
      if (name.length < 2) return NextResponse.json({ ok: false, error: "Name too short" }, { status: 400 });
      const [cat] = await db.select().from(storeCategories).where(eq(storeCategories.id, cid));
      if (!cat || cat.storeId !== store.id)
        return NextResponse.json({ ok: false, error: "Section not found" }, { status: 404 });
      await db.update(storeCategories).set({ name }).where(eq(storeCategories.id, cid));
      return ok();
    }
    case "categoryDelete": {
      const cid = getInt(body, "categoryId");
      const [cat] = await db.select().from(storeCategories).where(eq(storeCategories.id, cid));
      if (!cat || cat.storeId !== store.id)
        return NextResponse.json({ ok: false, error: "Section not found" }, { status: 404 });

      /* Deleting an aisle also removes its shelves, so release every product
         that pointed at either level. The items stay on the shelf as
         "uncategorised" rather than disappearing with the section. */
      const children = await db
        .select({ id: storeCategories.id })
        .from(storeCategories)
        .where(and(eq(storeCategories.storeId, store.id), eq(storeCategories.parentId, cid)));
      const ids = [cid, ...children.map((c) => c.id)];
      await db.update(products).set({ categoryId: null }).where(inArray(products.categoryId, ids));
      await db.delete(storeCategories).where(eq(storeCategories.id, cid));
      return ok();
    }
    case "categoryMove": {
      const cid = getInt(body, "categoryId");
      const dir = getString(body, "direction") === "up" ? -1 : 1;
      const [cat] = await db.select().from(storeCategories).where(eq(storeCategories.id, cid));
      if (!cat || cat.storeId !== store.id)
        return NextResponse.json({ ok: false, error: "Section not found" }, { status: 404 });
      const siblings = await db
        .select()
        .from(storeCategories)
        .where(
          and(
            eq(storeCategories.storeId, store.id),
            cat.parentId ? eq(storeCategories.parentId, cat.parentId) : isNull(storeCategories.parentId)
          )
        )
        .orderBy(asc(storeCategories.sortOrder), asc(storeCategories.id));
      const idx = siblings.findIndex((c) => c.id === cid);
      const swapWith = siblings[idx + dir];
      if (!swapWith) return ok();
      await db.update(storeCategories).set({ sortOrder: swapWith.sortOrder }).where(eq(storeCategories.id, cat.id));
      await db.update(storeCategories).set({ sortOrder: cat.sortOrder }).where(eq(storeCategories.id, swapWith.id));
      return ok();
    }
    case "dealAdd": {
      const pid = getInt(body, "productId");
      const price = getNumber(body, "price");
      const [prod] = await db.select().from(products).where(eq(products.id, pid));
      if (!prod || prod.storeId !== store.id) return NextResponse.json({ ok: false, error: "Product not found" }, { status: 404 });
      if (!Number.isFinite(price) || price <= 0 || price >= prod.price)
        return NextResponse.json({ ok: false, error: "Deal price must be below the normal price." }, { status: 400 });
      const stockLimit = Math.max(1, getInt(body, "stockLimit", 10) || 10);
      const hours = getInt(body, "hours", 24) || 24;
      await db.insert(deals).values({
        productId: pid,
        storeId: store.id,
        price: Math.round(price),
        stockLimit,
        sold: 0,
        endsAt: new Date(Date.now() + hours * 3600_000),
        isApproved: true,
      });
      return ok();
    }
    default:
      return null;
  }
}
