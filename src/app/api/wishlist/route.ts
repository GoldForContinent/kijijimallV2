import { NextResponse } from "next/server";
import { db } from "@/db";
import { wishlists } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";
import { rejectCrossSite } from "@/lib/csrf";

export const dynamic = "force-dynamic";

/* Guests are device-only: these handlers simply no-op successfully so the
   client never sees an error. Signed-in users get a server copy that follows
   them across devices. */

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: true, data: [] });

  const [row] = await db.select().from(wishlists).where(eq(wishlists.userId, user.id));
  return NextResponse.json({ ok: true, data: row?.items ?? [] });
}

export async function PUT(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: true, synced: false });

  let body: { items?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }
  if (!Array.isArray(body.items)) {
    return NextResponse.json({ ok: false, error: "items must be an array" }, { status: 400 });
  }

  // cap the payload so it can't be abused as free storage
  const items = body.items.slice(0, 300);

  const [existing] = await db.select().from(wishlists).where(eq(wishlists.userId, user.id));
  if (existing) {
    await db
      .update(wishlists)
      .set({ items, updatedAt: new Date() })
      .where(eq(wishlists.id, existing.id));
  } else {
    await db.insert(wishlists).values({ userId: user.id, items });
  }

  return NextResponse.json({ ok: true, synced: true });
}
