import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { housing, viewingRequests } from "@/db/schema";
import { getSessionUser } from "@/lib/session";

type SessionUser = NonNullable<Awaited<ReturnType<typeof getSessionUser>>>;
type HousingRow = typeof housing.$inferSelect;

const HOUSING_STATUSES = ["pending", "verified", "rejected"] as const;
const VIEWING_STATUSES = ["new", "accepted", "declined", "done"] as const;

function isLandlord(user: SessionUser | null): user is SessionUser {
  return Boolean(user && (user.role === "landlord" || user.role === "admin"));
}

/** The landlord console is only for the landlord/host trade (and admins). */
export async function getLandlordUser() {
  const user = await getSessionUser();
  if (!user) return { ok: false as const, status: 401, error: "Sign in first" };
  if (!isLandlord(user))
    return { ok: false as const, status: 403, error: "A landlord or host account is required" };
  return { ok: true as const, user };
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

function normaliseListings(rows: HousingRow[]) {
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    image: r.image,
    listingType: r.listingType,
    rent: r.rent,
    nightlyRate: r.nightlyRate,
    minNights: r.minNights,
    cleaningFee: r.cleaningFee,
    maxGuests: r.maxGuests,
    deposit: r.deposit,
    bedrooms: r.bedrooms,
    bathrooms: r.bathrooms,
    amenities: r.amenities,
    address: r.address,
    zoneId: r.zoneId,
    landlordName: r.landlordName,
    landlordPhone: r.landlordPhone,
    status: r.status,
    isActive: r.isActive,
    manageToken: r.manageToken,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function listMyLandlordProperties() {
  const auth = await getLandlordUser();
  if (!auth.ok) return auth;

  const rows = await db
    .select()
    .from(housing)
    .where(auth.user.role === "admin" ? undefined : eq(housing.landlordUserId, auth.user.id))
    .orderBy(desc(housing.createdAt));

  return { ok: true as const, properties: normaliseListings(rows) };
}

export async function listMyLandlordViewings() {
  const auth = await getLandlordUser();
  if (!auth.ok) return auth;

  const where =
    auth.user.role === "admin"
      ? undefined
      : eq(housing.landlordUserId, auth.user.id);

  const rows = await db
    .select({
      id: viewingRequests.id,
      housingId: viewingRequests.housingId,
      kind: viewingRequests.kind,
      name: viewingRequests.name,
      phone: viewingRequests.phone,
      preferredDate: viewingRequests.preferredDate,
      checkIn: viewingRequests.checkIn,
      checkOut: viewingRequests.checkOut,
      guests: viewingRequests.guests,
      message: viewingRequests.message,
      status: viewingRequests.status,
      createdAt: viewingRequests.createdAt,
      propertyTitle: housing.title,
      listingType: housing.listingType,
    })
    .from(viewingRequests)
    .innerJoin(housing, eq(housing.id, viewingRequests.housingId))
    .where(where)
    .orderBy(desc(viewingRequests.createdAt));

  return {
    ok: true as const,
    viewings: rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
  };
}

async function ownedProperty(user: SessionUser, housingId: number) {
  const [row] = await db
    .select()
    .from(housing)
    .where(
      user.role === "admin"
        ? eq(housing.id, housingId)
        : and(eq(housing.id, housingId), eq(housing.landlordUserId, user.id))
    );
  return row ?? null;
}

export async function updateLandlordProperty(
  user: SessionUser,
  housingId: number,
  body: Record<string, unknown>
) {
  const house = await ownedProperty(user, housingId);
  if (!house) return { ok: false as const, status: 404, error: "Property not found" };

  const patch: Partial<typeof housing.$inferInsert> = {};

  const title = text(body.title, 100);
  if (title && title.length >= 3) patch.title = title;

  if (body.description !== undefined) patch.description = text(body.description, 400);

  const listingType = body.listingType === "stay" ? "stay" : body.listingType === "rent" ? "rent" : null;
  if (listingType) patch.listingType = listingType;

  if (body.rent !== undefined) {
    const rent = Math.round(Number(body.rent));
    if (!Number.isFinite(rent) || rent < 0)
      return { ok: false as const, status: 400, error: "Enter a valid monthly rent." };
    patch.rent = rent;
  }

  if (body.nightlyRate !== undefined) {
    const rate = Math.round(Number(body.nightlyRate));
    patch.nightlyRate = Number.isFinite(rate) && rate > 0 ? rate : null;
  }

  if (body.minNights !== undefined) patch.minNights = clampInt(body.minNights, 1, 60, 1);
  if (body.cleaningFee !== undefined) patch.cleaningFee = clampInt(body.cleaningFee, 0, 100_000, 0);
  if (body.maxGuests !== undefined) {
    const guests = clampInt(body.maxGuests, 1, 30, 0);
    patch.maxGuests = guests > 0 ? guests : null;
  }
  if (body.deposit !== undefined) patch.deposit = clampInt(body.deposit, 0, 10_000_000, 0);
  if (body.bedrooms !== undefined) patch.bedrooms = clampInt(body.bedrooms, 1, 20, 1);
  if (body.bathrooms !== undefined) patch.bathrooms = clampInt(body.bathrooms, 1, 20, 1);
  if (body.address !== undefined) patch.address = text(body.address, 120) ?? house.address;
  if (body.zoneId !== undefined) {
    const zoneId = clampInt(body.zoneId, 1, 1_000_000, house.zoneId);
    patch.zoneId = zoneId;
  }

  if (Array.isArray(body.amenities)) {
    patch.amenities = body.amenities
      .filter((a): a is string => typeof a === "string")
      .map((a) => a.trim().slice(0, 40))
      .filter(Boolean)
      .slice(0, 12);
  }

  if (body.isActive !== undefined) patch.isActive = Boolean(body.isActive);

  /* A landlord may not verify their own listing; only admin can move that. */
  if (user.role === "admin" && typeof body.status === "string") {
    if ((HOUSING_STATUSES as readonly string[]).includes(body.status)) {
      patch.status = body.status as (typeof HOUSING_STATUSES)[number];
    }
  }

  if (Object.keys(patch).length === 0) return { ok: true as const, updated: false };

  await db.update(housing).set(patch).where(eq(housing.id, housingId));
  return { ok: true as const, updated: true };
}

export async function deleteLandlordProperty(user: SessionUser, housingId: number) {
  const house = await ownedProperty(user, housingId);
  if (!house) return { ok: false as const, status: 404, error: "Property not found" };
  await db.delete(housing).where(eq(housing.id, housingId));
  return { ok: true as const, deleted: true };
}

export async function updateLandlordViewing(
  user: SessionUser,
  viewingId: number,
  status: string
) {
  if (!(VIEWING_STATUSES as readonly string[]).includes(status))
    return { ok: false as const, status: 400, error: "Unknown viewing status" };

  const [row] = await db
    .select({ id: viewingRequests.id, housingId: viewingRequests.housingId })
    .from(viewingRequests)
    .where(eq(viewingRequests.id, viewingId));
  if (!row) return { ok: false as const, status: 404, error: "Request not found" };

  const house = await ownedProperty(user, row.housingId);
  if (!house) return { ok: false as const, status: 404, error: "Request not found" };

  await db
    .update(viewingRequests)
    .set({ status })
    .where(eq(viewingRequests.id, viewingId));
  return { ok: true as const, updated: true };
}
