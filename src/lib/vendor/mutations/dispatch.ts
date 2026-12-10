import { NextResponse } from "next/server";
import type { stores } from "@/db/schema";
import { storeCanTrade, STORE_PENDING_MESSAGE } from "@/lib/vendorAuth";
import { handleVendorAgreementAction } from "./agreements";
import { handleVendorCatalogAction } from "./catalog";
import { handleVendorOrderAction } from "./orders";
import { handleVendorPharmacyAction } from "./pharmacy";
import { handleVendorSettingsAction } from "./settings";

type Store = typeof stores.$inferSelect;
type User = { id: number; name?: string | null };

/* Pending vendors may finish setup (profile, payment details, categories,
   draft products). They cannot go live or sell until admin verifies them. */
const LIVE_ACTIONS = new Set(["toggleOpen", "dealAdd"]);

export async function dispatchVendorMutation(
  action: string,
  store: Store,
  authUser: User,
  body: Record<string, unknown>,
  req: Request
): Promise<NextResponse | null> {
  if (LIVE_ACTIONS.has(action) && !storeCanTrade(store)) {
    return NextResponse.json({ ok: false, error: STORE_PENDING_MESSAGE }, { status: 403 });
  }
  return (
    (await handleVendorAgreementAction(action, store, authUser as { id: number }, body, req)) ??
    (await handleVendorOrderAction(action, store, authUser, body)) ??
    (await handleVendorSettingsAction(action, store, body)) ??
    (await handleVendorCatalogAction(action, store, body)) ??
    (await handleVendorPharmacyAction(action, store, body))
  );
}
