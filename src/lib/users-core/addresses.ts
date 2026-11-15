import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { addresses, zones } from "@/db/schema";
import { getSessionUser } from "@/lib/session";

type Fail = { ok: false; status: number; error: string };

export async function listMyAddresses(): Promise<Fail | { ok: true; data: any[] }> {
  const user = await getSessionUser();
  if (!user) return { ok: false, status: 401, error: "Sign in to view your addresses." };

  const rows = await db
    .select()
    .from(addresses)
    .where(eq(addresses.userId, user.id))
    .orderBy(asc(addresses.id));

  const zoneRows = await db.select().from(zones).where(eq(zones.isActive, true));
  const zoneName = new Map(zoneRows.map((z) => [z.id, z.name]));

  return {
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
  };
}

export async function createMyAddress(body: Record<string, unknown>): Promise<Fail | { ok: true; data: any }> {
  const user = await getSessionUser();
  if (!user) return { ok: false, status: 401, error: "Sign in to save an address." };

  const label = String(body.label ?? "Home").trim().slice(0, 30) || "Home";
  const street = String(body.street ?? "").trim();
  if (street.length < 3) return { ok: false, status: 400, error: "Enter a street / estate / building." };
  const notes = typeof body.notes === "string" ? body.notes.trim().slice(0, 200) || null : null;
  const lat = typeof body.lat === "string" && body.lat.trim() ? body.lat.trim() : null;
  const lng = typeof body.lng === "string" && body.lng.trim() ? body.lng.trim() : null;

  const existing = await db.select().from(addresses).where(eq(addresses.userId, user.id));
  const isFirst = existing.length === 0;

  let zoneId: number | null = null;
  if (body.zoneId !== undefined && body.zoneId !== null && body.zoneId !== "") {
    const z = Number(body.zoneId);
    if (!Number.isInteger(z)) return { ok: false, status: 400, error: "Zone is invalid." };
    const [row] = await db.select().from(zones).where(eq(zones.id, z));
    if (!row) return { ok: false, status: 400, error: "Zone not found." };
    zoneId = z;
  } else {
    const [first] = await db.select().from(zones).where(eq(zones.isActive, true)).limit(1);
    zoneId = first?.id ?? null;
  }

  const [row] = await db
    .insert(addresses)
    .values({ userId: user.id, label, street, zoneId, lat, lng, notes, isDefault: isFirst })
    .returning();

  return {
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
  };
}
