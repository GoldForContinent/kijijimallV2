import { NextResponse } from "next/server";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";
import { rejectCrossSite } from "@/lib/csrf";

export const dynamic = "force-dynamic";

const bad = (error: string, status = 400) =>
  NextResponse.json({ ok: false, error }, { status });

export async function GET() {
  const user = await getSessionUser();
  if (!user) return bad("Sign in to view your notifications.", 401);

  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, user.id))
    .orderBy(desc(notifications.createdAt))
    .limit(100);

  const unread = rows.filter((r) => !r.isRead).length;

  return NextResponse.json({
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
  });
}

/** Mark a single notification (or all, with { all: true }) as read. */
export async function PATCH(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const user = await getSessionUser();
  if (!user) return bad("Sign in first.", 401);

  let body: { id?: number; all?: boolean };
  try {
    body = await req.json();
  } catch {
    return bad("Bad request");
  }

  if (body.all) {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, user.id));
    return NextResponse.json({ ok: true, unread: 0 });
  }

  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0) return bad("Notification id required.");

  await db
    .update(notifications)
    .set({ isRead: true })
    .where(and(eq(notifications.id, id), eq(notifications.userId, user.id)));

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const user = await getSessionUser();
  if (!user) return bad("Sign in first.", 401);

  let body: { id?: number; all?: boolean };
  try {
    body = await req.json();
  } catch {
    return bad("Bad request");
  }

  if (body.all) {
    await db.delete(notifications).where(eq(notifications.userId, user.id));
    return NextResponse.json({ ok: true });
  }

  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0) return bad("Notification id required.");

  await db
    .delete(notifications)
    .where(and(eq(notifications.id, id), eq(notifications.userId, user.id)));

  return NextResponse.json({ ok: true });
}
