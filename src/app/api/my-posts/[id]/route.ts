import { NextResponse } from "next/server";
import { db } from "@/db";
import { listings } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";
import { rejectCrossSite } from "@/lib/csrf";

export const dynamic = "force-dynamic";

export async function PATCH(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const csrf = rejectCrossSite(_req);
  if (csrf) return csrf;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Sign in first" }, { status: 401 });

  const { id } = await params;
  const idNum = Number(id);
  if (!Number.isInteger(idNum)) return NextResponse.json({ ok: false, error: "Invalid post id" }, { status: 400 });

  let body: Record<string, unknown> = {};
  try {
    body = await _req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }

  const row = await db
    .select()
    .from(listings)
    .where(eq(listings.id, idNum))
    .limit(1);

  if (!row[0]) return NextResponse.json({ ok: false, error: "Post not found" }, { status: 404 });
  if (row[0].sellerUserId !== user.id)
    return NextResponse.json({ ok: false, error: "Not your post" }, { status: 403 });

  const updates: Record<string, unknown> = {};
  if (typeof body.isActive === "boolean") updates.isActive = body.isActive;
  if (typeof body.isSold === "boolean") updates.isSold = body.isSold;

  if (Object.keys(updates).length === 0)
    return NextResponse.json({ ok: false, error: "Nothing to update" }, { status: 400 });

  await db.update(listings).set(updates).where(eq(listings.id, idNum));

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const csrf = rejectCrossSite(_req);
  if (csrf) return csrf;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Sign in first" }, { status: 401 });

  const { id } = await params;
  const idNum = Number(id);
  if (!Number.isInteger(idNum)) return NextResponse.json({ ok: false, error: "Invalid post id" }, { status: 400 });

  const row = await db
    .select()
    .from(listings)
    .where(eq(listings.id, idNum))
    .limit(1);

  if (!row[0]) return NextResponse.json({ ok: false, error: "Post not found" }, { status: 404 });
  if (row[0].sellerUserId !== user.id)
    return NextResponse.json({ ok: false, error: "Not your post" }, { status: 403 });

  await db.delete(listings).where(eq(listings.id, idNum));

  return NextResponse.json({ ok: true });
}
