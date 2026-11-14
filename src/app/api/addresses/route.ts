import { NextResponse } from "next/server";
import { db } from "@/db";
import { addresses, zones } from "@/db/schema";
import { and, asc, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";
import { rejectCrossSite } from "@/lib/csrf";

export const dynamic = "force-dynamic";

const bad = (error: string, status = 400) =>
  NextResponse.json({ ok: false, error }, { status });

export async function GET() {
  const user = await getSessionUser();
  if (!user) return bad("Sign in to view your addresses.", 401);

  const rows = await db
    .select()
    .from(addresses)
    .where(eq(addresses.userId, user.id))
    .orderBy(asc(addresses.id));

  const zoneRows = await db.select().from(zones).where(eq(zones.isActive, true));
  const zoneName = new Map(zoneRows.map((z) => [z.id, z.name]));

  return NextResponse.json({
    ok: true,
    data: rows.map((r) => ({
      id: r.id,
      label: r.label,
      street: r.street,
      zoneId: r.zoneId,
      zoneName: r.zoneId ? (zoneName.get(r.zoneId) ?? "") : "",
      lat: r.lat,
      lng: r.lng,
      notes: r.notes,
      isDefault: r.isDefault,
      createdAt: r.createdAt.toISOString(),
    })),
  });
}

export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const user = await getSessionUser();
  if (!user) return bad("Sign in to save an address.", 401);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return bad("Bad request");
  }

  const label = String(body.label ?? "Home").trim().slice(0, 30) || "Home";
  const street = String(body.street ?? "").trim();
  if (street.length < 3) return bad("Enter a street / estate / building.");
  const notes = typeof body.notes === "string" ? body.notes.trim().slice(0, 200) || null : null;
  const lat = typeof body.lat === "string" && body.lat.trim() ? body.lat.trim() : null;
  const lng = typeof body.lng === "string" && body.lng.trim() ? body.lng.trim() : null;

  const existing = await db
    .select()
    .from(addresses)
    .where(eq(addresses.userId, user.id));
  const isFirst = existing.length === 0;

  let zoneId: number | null = null;
  if (body.zoneId !== undefined && body.zoneId !== null && body.zoneId !== "") {
    const z = Number(body.zoneId);
    if (!Number.isInteger(z)) return bad("Zone is invalid.");
    const [row] = await db.select().from(zones).where(eq(zones.id, z));
    if (!row) return bad("Zone not found.");
    zoneId = z;
  } else {
    const [first] = await db.select().from(zones).where(eq(zones.isActive, true)).limit(1);
    zoneId = first?.id ?? null;
  }

  const [row] = await db
    .insert(addresses)
    .values({
      userId: user.id,
      label,
      street,
      zoneId,
      lat,
      lng,
      notes,
      isDefault: isFirst,
    })
    .returning();

  return NextResponse.json({
    ok: true,
    data: {
      id: row.id,
      label: row.label,
      street: row.street,
      zoneId: row.zoneId,
      zoneName: "",
      lat: row.lat,
      lng: row.lng,
      notes: row.notes,
      isDefault: row.isDefault,
      createdAt: row.createdAt.toISOString(),
    },
  });
}
