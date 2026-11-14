import { NextResponse } from "next/server";
import { and, count, gte } from "drizzle-orm";
import { db } from "@/db";
import { authEvents, housing, viewingRequests } from "@/db/schema";
import { eq } from "drizzle-orm";
import { rejectCrossSite } from "@/lib/csrf";

export const dynamic = "force-dynamic";

const VIEWING_WINDOW_MS = 60 * 60 * 1000;
const MAX_VIEWINGS_PER_IP = 10;

function clientIp(req: Request): string | null {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim() || null;
  return req.headers.get("x-real-ip") ?? null;
}

async function tooManyViewingRequests(ip: string | null): Promise<boolean> {
  if (!ip) return false;
  const since = new Date(Date.now() - VIEWING_WINDOW_MS);
  const [byIp] = await db
    .select({ n: count() })
    .from(authEvents)
    .where(and(eq(authEvents.identifier, `viewing:submit:ip:${ip}`), gte(authEvents.createdAt, since)));
  return Number(byIp?.n ?? 0) >= MAX_VIEWINGS_PER_IP;
}

async function recordViewingRequest(ip: string | null) {
  if (!ip) return;
  try {
    await db.insert(authEvents).values({ identifier: `viewing:submit:ip:${ip}`, ip, success: true, userId: null });
  } catch {
    /* best effort */
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const ip = clientIp(req);
  if (await tooManyViewingRequests(ip)) {
    return NextResponse.json({ ok: false, error: "Too many requests. Please try again later." }, { status: 429 });
  }
  const { id } = await params;
  const numId = Number(id);
  if (!Number.isInteger(numId)) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });

  const [house] = await db.select().from(housing).where(eq(housing.id, numId));
  if (!house) return NextResponse.json({ ok: false, error: "Listing not found" }, { status: 404 });

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }

  const name = String(body.name ?? "").trim();
  const phone = String(body.phone ?? "").trim();
  if (name.length < 2) return NextResponse.json({ ok: false, error: "Enter your name." }, { status: 400 });
  if (phone.replace(/\D/g, "").length < 9)
    return NextResponse.json({ ok: false, error: "Enter a valid phone number." }, { status: 400 });

  await db.insert(viewingRequests).values({
    housingId: house.id,
    name,
    phone,
    preferredDate: String(body.preferredDate ?? "").trim().slice(0, 60) || null,
    message: String(body.message ?? "").trim().slice(0, 300) || null,
    status: "new",
  });

  await recordViewingRequest(ip);
  return NextResponse.json({ ok: true });
}
