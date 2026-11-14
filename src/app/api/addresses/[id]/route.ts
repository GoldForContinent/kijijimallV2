import { NextResponse } from "next/server";
import { db } from "@/db";
import { addresses, zones } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";
import { rejectCrossSite } from "@/lib/csrf";

export const dynamic = "force-dynamic";

const bad = (error: string, status = 400) =>
  NextResponse.json({ ok: false, error }, { status });

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const user = await getSessionUser();
  if (!user) return bad("Sign in first.", 401);

  const { id } = await params;
  const addressId = Number(id);
  if (!Number.isInteger(addressId) || addressId <= 0) return bad("Not found", 404);

  const [existing] = await db
    .select()
    .from(addresses)
    .where(and(eq(addresses.id, addressId), eq(addresses.userId, user.id)))
    .limit(1);
  if (!existing) return bad("Address not found", 404);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return bad("Bad request");
  }

  const patch: Partial<typeof addresses.$inferInsert> = {};
  if (typeof body.label === "string") patch.label = body.label.trim().slice(0, 30) || "Home";
  if (typeof body.street === "string") {
    const street = body.street.trim();
    if (street.length < 3) return bad("Enter a street / estate / building.");
    patch.street = street;
  }
  if (typeof body.notes === "string") patch.notes = body.notes.trim().slice(0, 200) || null;
  if (body.zoneId !== undefined) {
    if (body.zoneId === null || body.zoneId === "") {
      patch.zoneId = null;
    } else {
      const z = Number(body.zoneId);
      if (!Number.isInteger(z)) return bad("Zone is invalid.");
      const [row] = await db.select().from(zones).where(eq(zones.id, z));
      if (!row) return bad("Zone not found.");
      patch.zoneId = z;
    }
  }
  if (body.isDefault === true) {
    // only one default per user — clear the others first
    await db
      .update(addresses)
      .set({ isDefault: false })
      .where(eq(addresses.userId, user.id));
    patch.isDefault = true;
  } else if (body.isDefault === false) {
    patch.isDefault = false;
  }

  if (Object.keys(patch).length === 0) return bad("Nothing to update.");

  const [row] = await db
    .update(addresses)
    .set(patch)
    .where(eq(addresses.id, addressId))
    .returning();

  return NextResponse.json({ ok: true, data: row });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const csrf = rejectCrossSite(_req);
  if (csrf) return csrf;
  const user = await getSessionUser();
  if (!user) return bad("Sign in first.", 401);

  const { id } = await params;
  const addressId = Number(id);
  if (!Number.isInteger(addressId) || addressId <= 0) return bad("Not found", 404);

  const [existing] = await db
    .select()
    .from(addresses)
    .where(and(eq(addresses.id, addressId), eq(addresses.userId, user.id)))
    .limit(1);
  if (!existing) return bad("Address not found", 404);

  await db.delete(addresses).where(eq(addresses.id, addressId));

  // if the deleted one was the default, promote the oldest remaining
  if (existing.isDefault) {
    const [next] = await db
      .select()
      .from(addresses)
      .where(eq(addresses.userId, user.id))
      .orderBy(addresses.createdAt)
      .limit(1);
    if (next) {
      await db
        .update(addresses)
        .set({ isDefault: true })
        .where(eq(addresses.id, next.id));
    }
  }

  return NextResponse.json({ ok: true });
}
