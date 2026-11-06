import { NextResponse } from "next/server";
import { db } from "@/db";
import { listings, zones } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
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

  return NextResponse.json({ ok: true, id: row.id });
}
