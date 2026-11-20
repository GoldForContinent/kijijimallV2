import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { settings, stores } from "@/db/schema";
import { getNumber, getTrimmedString, optionalString } from "./validate";

const ok = () => NextResponse.json({ ok: true });
type Store = typeof stores.$inferSelect;
type StoreUpdateInput = {
  tagline?: string;
  deliveryFee: number;
  minOrder: number;
  prepMinutes: number;
  mpesaTill: string | null | undefined;
  paymentProvider: "till" | "paybill" | "bank" | undefined;
  paybillNumber: string | null | undefined;
  paymentAccountNumber: string | null | undefined;
  paymentBankName: string | null | undefined;
  paymentAccountName: string | null | undefined;
  paymentInstructions: string | null | undefined;
  legalName: string | null | undefined;
  registrationNumber: string | null | undefined;
  feePhone: string | null | undefined;
};

export async function handleVendorSettingsAction(action: string, store: Store, body: Record<string, unknown>) {
  switch (action) {
    case "toggleOpen":
      await db.update(stores).set({ isOpen: !store.isOpen }).where(eq(stores.id, store.id));
      return ok();
    case "storeUpdate": {
      const optional = (key: string, maxLen: number) =>
        Object.prototype.hasOwnProperty.call(body, key) ? optionalString(body, key, { maxLen }) : undefined;
      const input: StoreUpdateInput = {
        tagline: typeof body.tagline === "string" ? body.tagline : undefined,
        deliveryFee: Math.max(0, getNumber(body, "deliveryFee", 0) || 0),
        minOrder: Math.max(0, getNumber(body, "minOrder", 0) || 0),
        prepMinutes: Math.max(5, getNumber(body, "prepMinutes", 15) || 15),
        mpesaTill:
          typeof body.mpesaTill === "string"
            ? (getTrimmedString(body, "mpesaTill").slice(0, 40) || null)
            : undefined,
        paymentProvider:
          body.paymentProvider === "paybill" || body.paymentProvider === "bank"
            ? body.paymentProvider
            : body.paymentProvider === "till"
              ? "till"
              : undefined,
        paybillNumber: optional("paybillNumber", 40),
        paymentAccountNumber: optional("paymentAccountNumber", 80),
        paymentBankName: optional("paymentBankName", 80),
        paymentAccountName: optional("paymentAccountName", 120),
        paymentInstructions: optional("paymentInstructions", 240),
        legalName:
          typeof body.legalName === "string"
            ? (getTrimmedString(body, "legalName").slice(0, 120) || null)
            : undefined,
        registrationNumber:
          typeof body.registrationNumber === "string"
            ? (getTrimmedString(body, "registrationNumber").slice(0, 60) || null)
            : undefined,
        feePhone:
          typeof body.feePhone === "string"
            ? (getTrimmedString(body, "feePhone").slice(0, 20) || null)
            : undefined,
      };
      await db
        .update(stores)
        .set({
          tagline: input.tagline ?? store.tagline,
          deliveryFee: input.deliveryFee,
          minOrder: input.minOrder,
          prepMinutes: input.prepMinutes,
          /* Where customers send the money. The till number is what the
             checkout shows them, so it has to be right. */
          mpesaTill: input.mpesaTill,
          paymentProvider: input.paymentProvider,
          paybillNumber: input.paybillNumber,
          paymentAccountNumber: input.paymentAccountNumber,
          paymentBankName: input.paymentBankName,
          paymentAccountName: input.paymentAccountName,
          paymentInstructions: input.paymentInstructions,
          /* Who the vendor is — the agreement is signed by a named business. */
          legalName: input.legalName,
          registrationNumber: input.registrationNumber,
          feePhone: input.feePhone,
        })
        .where(eq(stores.id, store.id));
      return ok();
    }
    case "busyMode": {
      const minutes = Math.max(5, Math.min(180, getNumber(body, "minutes", 30) || 30));
      await db.update(stores).set({ isOpen: false, prepMinutes: minutes }).where(eq(stores.id, store.id));
      return ok();
    }
    /* ---------- delivery windows (reorder dashboard) ---------- */
    case "deliveryWindowsSave": {
      const raw = Array.isArray(body.windows) ? (body.windows as unknown[]) : [];
      const windows = raw.map((w) => String(w ?? "").trim()).filter((w) => w.length >= 3);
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
