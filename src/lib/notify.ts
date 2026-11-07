import "server-only";
import { db } from "@/db";
import { notifications, users } from "@/db/schema";
import { eq } from "drizzle-orm";

/* ==========================================================================
   Create in-app notifications. Best-effort: callers (order status, price
   drops) should not fail because a notification insert failed.
   ========================================================================== */

/** Notify by user id. */
export async function notify(
  userId: number,
  title: string,
  body?: string,
  link?: string
) {
  try {
    await db.insert(notifications).values({
      userId,
      title,
      body: body ?? null,
      link: link ?? null,
    });
  } catch (e) {
    console.warn("[notify] failed:", (e as Error).message);
  }
}

/** Notify by phone (orders / listings are keyed by phone, not user id). */
export async function notifyByPhone(
  phone: string,
  title: string,
  body?: string,
  link?: string
) {
  if (!phone) return;
  try {
    const [u] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.phone, phone))
      .limit(1);
    if (u) await notify(u.id, title, body, link);
  } catch (e) {
    console.warn("[notifyByPhone] failed:", (e as Error).message);
  }
}
