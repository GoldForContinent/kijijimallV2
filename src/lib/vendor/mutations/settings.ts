import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { settings, stores } from "@/db/schema";

const ok = () => NextResponse.json({ ok: true });
type Store = typeof stores.$inferSelect;

export async function handleVendorSettingsAction(action: string, store: Store, body: Record<string, unknown>) {
  switch (action) {
    case "toggleOpen":
      await db.update(stores).set({ isOpen: !store.isOpen }).where(eq(stores.id, store.id));
      return ok();
    case "storeUpdate":
      await db
        .update(stores)
        .set({
          tagline: typeof body.tagline === "string" ? body.tagline : store.tagline,
          deliveryFee: Math.max(0, Number(body.deliveryFee) || 0),
          minOrder: Math.max(0, Number(body.minOrder) || 0),
          prepMinutes: Math.max(5, Number(body.prepMinutes) || 15),
          /* Where customers send the money. The till number is what the
             checkout shows them, so it has to be right. */
          mpesaTill:
            typeof body.mpesaTill === "string"
              ? body.mpesaTill.trim().slice(0, 40) || null
              : undefined,
          /* Who the vendor is — the agreement is signed by a named business. */
          legalName:
            typeof body.legalName === "string"
              ? body.legalName.trim().slice(0, 120) || null
              : undefined,
          registrationNumber:
            typeof body.registrationNumber === "string"
              ? body.registrationNumber.trim().slice(0, 60) || null
              : undefined,
          feePhone:
            typeof body.feePhone === "string"
              ? body.feePhone.trim().slice(0, 20) || null
              : undefined,
        })
        .where(eq(stores.id, store.id));
      return ok();
    case "busyMode": {
      const minutes = Math.max(5, Math.min(180, Number(body.minutes) || 30));
      await db.update(stores).set({ isOpen: false, prepMinutes: minutes }).where(eq(stores.id, store.id));
      return ok();
    }
    /* ---------- delivery windows (reorder dashboard) ---------- */
    case "deliveryWindowsSave": {
      const raw = Array.isArray(body.windows) ? (body.windows as unknown[]) : [];
      const windows = raw.map((w) => String(w).trim()).filter((w) => w.length >= 3);
      if (windows.length === 0)
        return NextResponse.json({ ok: false, error: "Keep at least one delivery window." }, { status: 400 });
      const key = `deliveryWindows:${store.id}`;
      const [existing] = await db.select().from(settings).where(eq(settings.key, key));
      if (existing) {
        await db.update(settings).set({ value: JSON.stringify(windows) }).where(eq(settings.id, existing.id));
      } else {
        await db.insert(settings).values({ key, value: JSON.stringify(windows) });
      }
      return ok();
    }
    default:
      return null;
  }
}
