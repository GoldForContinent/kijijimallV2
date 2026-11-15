import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { consultations, orders, products, stores } from "@/db/schema";
import { generateDeliveryCode } from "@/lib/auth";
import { getInt, getTrimmedString } from "./validate";

const ok = () => NextResponse.json({ ok: true });
type Store = typeof stores.$inferSelect;

export async function handleVendorPharmacyAction(action: string, store: Store, body: Record<string, unknown>) {
  switch (action) {
    /* ---------- pharmacy: review a consultation, then dispense ---------- */
    case "consultReply": {
      const cid = getInt(body, "consultationId");
      const [c] = await db.select().from(consultations).where(eq(consultations.id, cid));
      if (!c || c.storeId !== store.id)
        return NextResponse.json({ ok: false, error: "Request not found" }, { status: 404 });
      const status = body.status === "rejected" ? "rejected" : "approved";
      const note = getTrimmedString(body, "note");
      if (note.length < 3)
        return NextResponse.json({ ok: false, error: "Write a short note for the customer." }, { status: 400 });

      /* what the pharmacist decided to dispense */
      const chosen = Array.isArray(body.items) ? (body.items as unknown[]) : [];
      const items: NonNullable<typeof consultations.$inferInsert["items"]> = [];
      for (const pickRaw of chosen) {
        if (!pickRaw || typeof pickRaw !== "object") continue;
        const pick = pickRaw as Record<string, unknown>;
        const [p] = await db.select().from(products).where(eq(products.id, getInt(pick, "productId")));
        if (!p || p.storeId !== store.id) continue;
        const qty = Math.max(1, getInt(pick, "qty", 1) || 1);
        items.push({
          productId: p.id,
          name: p.name,
          image: p.image ?? undefined,
          price: p.price,
          qty,
          storeId: store.id,
          storeSlug: store.slug,
          storeName: store.name,
        });
      }
      if (status === "approved" && items.length === 0)
        return NextResponse.json(
          { ok: false, error: "Pick at least one item to dispense, or reject the request." },
          { status: 400 }
        );

      await db
        .update(consultations)
        .set({ status, pharmacistNote: note, items })
        .where(eq(consultations.id, cid));
      return ok();
    }
    case "consultDispense": {
      const cid = getInt(body, "consultationId");
      const [c] = await db.select().from(consultations).where(eq(consultations.id, cid));
      if (!c || c.storeId !== store.id)
        return NextResponse.json({ ok: false, error: "Request not found" }, { status: 404 });
      if (c.status !== "approved" || c.items.length === 0)
        return NextResponse.json({ ok: false, error: "Review this request before dispensing." }, { status: 400 });

      const subtotal = c.items.reduce((a, i) => a + i.price * i.qty, 0);
      const total = subtotal + store.deliveryFee;
      const orderNo = `PH${Date.now().toString().slice(-8)}`;
      const [created] = await db
        .insert(orders)
        .values({
          orderNo,
          zoneId: store.zoneId,
          storeId: store.id,
          flowType: "pharmacy",
          customerName: c.customerName,
          customerPhone: c.customerPhone,
          address: "Prescription collection",
          notes: `Pharmacist note: ${c.pharmacistNote ?? ""}`,
          items: c.items,
          subtotal,
          deliveryFee: store.deliveryFee,
          total,
          paymentMethod: "cod",
          paymentStatus: "pending",
          status: "accepted",
          deliveryOtp: generateDeliveryCode(),
          statusLog: [{ status: "accepted", at: new Date().toISOString(), note: "Dispensed after pharmacist review" }],
        })
        .returning();
      await db
        .update(consultations)
        .set({ status: "dispensed", orderId: created.id })
        .where(eq(consultations.id, cid));
      return ok();
    }
    default:
      return null;
  }
}
