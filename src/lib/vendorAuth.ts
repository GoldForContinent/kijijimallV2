import "server-only";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { stores } from "@/db/schema";
import { getSessionUser } from "@/lib/session";

export type VendorAuthResult =
  | { error: "Not signed in"; user: null; store: null }
  | { error: "Not a vendor account"; user: NonNullable<Awaited<ReturnType<typeof getSessionUser>>>; store: null }
  | { error: "No store linked to this account"; user: NonNullable<Awaited<ReturnType<typeof getSessionUser>>>; store: null }
  | { error: null; user: NonNullable<Awaited<ReturnType<typeof getSessionUser>>>; store: typeof stores.$inferSelect };


export function storeCanTrade(store: { isVerified: boolean; status: string }) {
  return store.isVerified === true && store.status === "approved";
}

export const STORE_PENDING_MESSAGE =
  "Your store is pending admin verification. You can finish setup now, but you can't go live or sell until you're approved.";

export async function getMyVendorStore(): Promise<VendorAuthResult> {
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in", user: null, store: null };
  if (user.role === "customer") return { error: "Not a vendor account", user, store: null };
  let store: typeof stores.$inferSelect | undefined;
  if (user.storeId) {
    [store] = await db.select().from(stores).where(eq(stores.id, user.storeId));
  }
  if (!store) {
    /* the account may still own a store it has not "selected" yet */
    [store] = await db.select().from(stores).where(eq(stores.ownerId, user.id));
  }
  /* Admins may inspect the vendor console against the first store. Everyone
     else must actually own a store — never fall back to store #1, which used
     to hand landlords and riders another vendor's orders and catalogue. */
  if (!store && user.role === "admin") {
    [store] = await db.select().from(stores).orderBy(sql`id`);
  }
  if (!store) return { error: "No store linked to this account", user, store: null };
  return { error: null, user, store };
}
