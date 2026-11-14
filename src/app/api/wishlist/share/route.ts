import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { db } from "@/db";
import { wishlistShares } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";
import { rejectCrossSite } from "@/lib/csrf";

export const dynamic = "force-dynamic";

const ShareRow = { token: wishlistShares.token, createdAt: wishlistShares.createdAt };

/** Create a shareable link to a snapshot of a single saved item. */
export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Sign in to share your wishlist." },
      { status: 401 }
    );
  }

  let body: { items?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }

  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (rawItems.length === 0) {
    return NextResponse.json({ ok: false, error: "Pick an item to share." }, { status: 400 });
  }

  const items = rawItems
    .filter((x): x is Record<string, unknown> => !!x && typeof x === "object")
    .map((x) => ({
      kind: String(x.kind ?? "product"),
      id: Number(x.id ?? 0),
      title: String(x.title ?? "Item").slice(0, 120),
      image: typeof x.image === "string" ? x.image.slice(0, 500) : undefined,
      price: Number(x.price ?? 0),
      subtitle: typeof x.subtitle === "string" ? x.subtitle.slice(0, 120) : undefined,
    }))
    .slice(0, 100);

  const token = randomBytes(16).toString("base64url");
  const [row] = await db
    .insert(wishlistShares)
    .values({ token, ownerUserId: user.id, items, createdAt: new Date() })
    .returning();

  return NextResponse.json({
    ok: true,
    data: { token: row.token, url: `/share/${row.token}` },
  });
}

/** List the caller's share links (to revoke them). */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: true, data: [] });

  const rows = await db
    .select(ShareRow)
    .from(wishlistShares)
    .where(eq(wishlistShares.ownerUserId, user.id))
    .orderBy(desc(wishlistShares.createdAt))
    .limit(10);

  return NextResponse.json({
    ok: true,
    data: rows.map((r) => ({
      token: r.token,
      url: `/share/${r.token}`,
      createdAt: r.createdAt.toISOString(),
    })),
  });
}

export async function DELETE(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });

  let body: { token?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }

  if (!body.token) return NextResponse.json({ ok: false, error: "Share token required." }, { status: 400 });

  await db
    .delete(wishlistShares)
    .where(eq(wishlistShares.token, body.token));
  return NextResponse.json({ ok: true });
}
