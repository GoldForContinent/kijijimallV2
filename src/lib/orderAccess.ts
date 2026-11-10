import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { riders, type orders } from "@/db/schema";
import { getSessionUser } from "@/lib/session";
import { normalisePhone } from "@/lib/auth";

/* ==========================================================================
   Who may see an order's private details (delivery code, phone, address, pin)?

   - the holder of the random per-order tracking token (the customer's link)
   - an admin
   - the customer, matched by the phone on their account
   - the rider assigned to that order

   Order ids are sequential, so without this check /order/1, /order/2, …
   would leak every customer's address and delivery code.
   ========================================================================== */

export type OrderRow = typeof orders.$inferSelect;

export async function canSeeOrder(order: OrderRow, token?: string | null): Promise<boolean> {
  if (token && order.publicToken && token === order.publicToken) return true;

  const user = await getSessionUser();
  if (!user) return false;
  if (user.role === "admin") return true;

  if (
    order.customerPhone &&
    user.phone &&
    normalisePhone(order.customerPhone) === normalisePhone(user.phone)
  ) {
    return true;
  }

  if (order.riderId) {
    const [rider] = await db.select().from(riders).where(eq(riders.id, order.riderId));
    if (rider?.userId && rider.userId === user.id) return true;
  }

  return false;
}
