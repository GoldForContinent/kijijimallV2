import { NextResponse } from "next/server";
import { and, count, desc, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { authEvents, listings, zones } from "@/db/schema";
import { getSessionUser } from "@/lib/session";
import { rejectCrossSite } from "@/lib/csrf";

export const dynamic = "force-dynamic";

const LISTING_WINDOW_MS = 60 * 60 * 1000;
const MAX_LISTINGS_PER_IP = 15;

function clientIp(req: Request): string | null {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim() || null;
  return req.headers.get("x-real-ip") ?? null;
}

async function tooManyListingSubmits(ip: string | null): Promise<boolean> {
  if (!ip) return false;
  const since = new Date(Date.now() - LISTING_WINDOW_MS);
  const [byIp] = await db
    .select({ n: count() })
    .from(authEvents)
    .where(and(eq(authEvents.identifier, `listing:submit:ip:${ip}`), gte(authEvents.createdAt, since)));
  return Number(byIp?.n ?? 0) >= MAX_LISTINGS_PER_IP;
}

async function recordListingSubmit(ip: string | null, userId: number | null) {
  if (!ip) return;
  try {
    await db.insert(authEvents).values({ identifier: `listing:submit:ip:${ip}`, ip, success: true, userId });
  } catch {
    /* best effort */
  }
}

/* Paginated marketplace feed for infinite scroll. */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const page = Math.max(1, Number(searchParams.get("page") ?? 1));
  const limit = Math.min(24, Math.max(1, Number(searchParams.get("limit") ?? 12)));
  const offset = (page - 1) * limit;

  const [zone] = await db.select().from(zones).where(eq(zones.isActive, true)).limit(1);
  const zoneId = Number(searchParams.get("zoneId") ?? zone?.id ?? 1);

  const rows = await db
    .select()
    .from(listings)
    .where(and(eq(listings.isActive, true), eq(listings.zoneId, zoneId), eq(listings.kind, "item")))
    .orderBy(desc(listings.createdAt))
    .limit(limit + 1)
    .offset(offset);

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;

  return NextResponse.json({
    ok: true,
    data: pageRows.map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      price: r.price,
      category: r.category,
      condition: r.condition,
      image: r.image,
      sellerName: r.sellerName,
      sellerPhone: r.sellerPhone,
      isNegotiable: r.isNegotiable,
      kind: r.kind,
      rateNote: r.rateNote,
      createdAt: r.createdAt.toISOString(),
    })),
    hasMore,
    page,
  });
}

export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const ip = clientIp(req);
  if (await tooManyListingSubmits(ip)) {
    return NextResponse.json({ ok: false, error: "Too many submissions. Please try again later." }, { status: 429 });
  }
  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }

  const user = await getSessionUser();
  const title = String(body.title ?? "").trim();
  const price = Number(body.price);
  const phone = String(body.sellerPhone ?? "").trim();

  if (title.length < 3) return NextResponse.json({ ok: false, error: "Title is too short." }, { status: 400 });
  if (title.length > 80) return NextResponse.json({ ok: false, error: "Title is too long (80 chars max)." }, { status: 400 });
  if (!Number.isFinite(price) || price <= 0 || price > 10_000_000)
    return NextResponse.json({ ok: false, error: "Enter a sensible price in KSh." }, { status: 400 });
  if (phone.replace(/\D/g, "").length < 9)
    return NextResponse.json({ ok: false, error: "A valid phone number is required so buyers can reach you." }, { status: 400 });

  const [zone] = await db.select().from(zones).where(eq(zones.isActive, true)).limit(1);

  const [row] = await db
    .insert(listings)
    .values({
      title,
      description: String(body.description ?? "").trim().slice(0, 400) || null,
      price: Math.round(price),
      category: String(body.category ?? "Other").slice(0, 40),
      condition: String(body.condition ?? "Used").slice(0, 20),
      image: typeof body.image === "string" ? body.image : null,
      zoneId: zone?.id ?? 1,
      sellerName: String(body.sellerName ?? "Neighbour").trim().slice(0, 60) || "Neighbour",
      sellerPhone: phone,
      sellerUserId: user?.id ?? null,
      isNegotiable: Boolean(body.isNegotiable),
      isActive: true,
      isSold: false,
    })
    .returning();

  await recordListingSubmit(ip, user?.id ?? null);
  return NextResponse.json({ ok: true, id: row.id });
}
