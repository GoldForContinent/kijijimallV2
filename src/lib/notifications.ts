import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { getSessionUser } from "@/lib/session";

type Fail = { ok: false; status: number; error: string };

export async function listMyNotifications(): Promise<Fail | { ok: true; data: { unread: number; items: any[] } }> {
  const user = await getSessionUser();
  if (!user) return { ok: false, status: 401, error: "Sign in to view your notifications." };

  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, user.id))
    .orderBy(desc(notifications.createdAt))
    .limit(100);

  const unread = rows.filter((r) => !r.isRead).length;
  return {
    ok: true,
    data: {
      unread,
      items: rows.map((r) => ({
        id: r.id,
        title: r.title,
        body: r.body,
        link: r.link,
        isRead: r.isRead,
        createdAt: r.createdAt.toISOString(),
      })),
    },
  };
}

export async function markNotificationsRead(body: { id?: number; all?: boolean }): Promise<Fail | { ok: true; unread?: number }> {
  const user = await getSessionUser();
  if (!user) return { ok: false, status: 401, error: "Sign in first." };

  if (body.all) {
    await db.update(notifications).set({ isRead: true }).where(eq(notifications.userId, user.id));
    return { ok: true, unread: 0 };
  }

  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0) return { ok: false, status: 400, error: "Notification id required." };

  await db
    .update(notifications)
    .set({ isRead: true })
    .where(and(eq(notifications.id, id), eq(notifications.userId, user.id)));
  return { ok: true };
}

export async function deleteNotifications(body: { id?: number; all?: boolean }): Promise<Fail | { ok: true }> {
  const user = await getSessionUser();
  if (!user) return { ok: false, status: 401, error: "Sign in first." };

  if (body.all) {
    await db.delete(notifications).where(eq(notifications.userId, user.id));
    return { ok: true };
  }

  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0) return { ok: false, status: 400, error: "Notification id required." };

  await db
    .delete(notifications)
    .where(and(eq(notifications.id, id), eq(notifications.userId, user.id)));
  return { ok: true };
}
