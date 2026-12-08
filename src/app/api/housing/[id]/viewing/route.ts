import { NextResponse } from "next/server";
import { clientIp } from "@/lib/clientIp";
import { and, count, gte } from "drizzle-orm";
import { db } from "@/db";
import { authEvents, housing, viewingRequests } from "@/db/schema";
import { eq } from "drizzle-orm";
import { rejectCrossSite } from "@/lib/csrf";
import { notify } from "@/lib/notify";

export const dynamic = "force-dynamic";

const VIEWING_WINDOW_MS = 60 * 60 * 1000;
const MAX_VIEWINGS_PER_IP = 10;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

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

  const kind = house.listingType === "stay" ? "booking" : "viewing";
  let checkIn: string | null = null;
  let checkOut: string | null = null;
  let guests: number | null = null;

  if (kind === "booking") {
    checkIn = String(body.checkIn ?? "").trim();
    checkOut = String(body.checkOut ?? "").trim();
    if (!ISO_DATE.test(checkIn) || !ISO_DATE.test(checkOut))
      return NextResponse.json({ ok: false, error: "Choose your check-in and check-out dates." }, { status: 400 });
    if (checkOut <= checkIn)
      return NextResponse.json({ ok: false, error: "Check-out must be after check-in." }, { status: 400 });
    guests = Math.max(1, Math.min(30, Number(body.guests) || 1));
  }

  await db.insert(viewingRequests).values({
    housingId: house.id,
    kind,
    name,
    phone,
    preferredDate: String(body.preferredDate ?? "").trim().slice(0, 60) || null,
    checkIn,
    checkOut,
    guests,
    message: String(body.message ?? "").trim().slice(0, 300) || null,
    status: "new",
  });

  /* Tell the landlord / host straight away, so the request does not sit in
     the console until someone happens to open it. */
  if (house.landlordUserId) {
    await notify(
      house.landlordUserId,
      kind === "booking" ? "New stay request" : "New viewing request",
      `${name} · ${house.title}`,
      "/landlord?tab=viewings"
    );
  }

  await recordViewingRequest(ip);
  return NextResponse.json({ ok: true });
}
