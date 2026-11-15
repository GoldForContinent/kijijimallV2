import type { NextResponse } from "next/server";
import type { stores } from "@/db/schema";
import { handleVendorAgreementAction } from "./agreements";
import { handleVendorCatalogAction } from "./catalog";
import { handleVendorOrderAction } from "./orders";
import { handleVendorPharmacyAction } from "./pharmacy";
import { handleVendorSettingsAction } from "./settings";

type Store = typeof stores.$inferSelect;
type User = { id: number; name?: string | null };

export async function dispatchVendorMutation(
  action: string,
  store: Store,
  authUser: User,
  body: Record<string, unknown>,
  req: Request
): Promise<NextResponse | null> {
  return (
    (await handleVendorAgreementAction(action, store, authUser as { id: number }, body, req)) ??
    (await handleVendorOrderAction(action, store, authUser, body)) ??
    (await handleVendorSettingsAction(action, store, body)) ??
    (await handleVendorCatalogAction(action, store, body)) ??
    (await handleVendorPharmacyAction(action, store, body))
  );
}
