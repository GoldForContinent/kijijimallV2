import { NextResponse } from "next/server";
import { db } from "@/db";
import { businessTypes, counties, deals, housing, stores, viewingRequests, zones } from "@/db/schema";
import { eq } from "drizzle-orm";
import { slugify } from "@/lib/utils";
import { adminOk, auditAdminAction, type AdminUser } from "@/lib/adminApi";
import { getInt, getNumber, getString, getTrimmedString } from "./validate";

type IdInput = { id: number };
type StoreBadge = "licensed" | "verified";

const ok = () => adminOk();

export async function handleVerifyStore(admin: AdminUser, body: Record<string, unknown>) {
  const input: IdInput & { badge: StoreBadge } = {
    id: getInt(body, "id"),
    badge: body.badge === "licensed" ? "licensed" : "verified",
  };
  await db
    .update(stores)
    .set({ isVerified: true, status: "approved", badge: input.badge })
    .where(eq(stores.id, input.id));
  await auditAdminAction(admin, "verifyStore", "store", input.id, { badge: input.badge });
  return ok();
}

export async function handleRejectStore(admin: AdminUser, body: Record<string, unknown>) {
  const input: IdInput = { id: getInt(body, "id") };
  await db
    .update(stores)
    .set({ isVerified: false, status: "rejected" })
    .where(eq(stores.id, input.id));
  await auditAdminAction(admin, "rejectStore", "store", input.id);
  return ok();
}

export async function handleResetStore(admin: AdminUser, body: Record<string, unknown>) {
  const input: IdInput = { id: getInt(body, "id") };
  await db
    .update(stores)
    .set({ isVerified: false, status: "pending" })
    .where(eq(stores.id, input.id));
  await auditAdminAction(admin, "resetStore", "store", input.id);
  return ok();
}

export async function handleVerifyHouse(admin: AdminUser, body: Record<string, unknown>) {
  const input: IdInput = { id: getInt(body, "id") };
  await db.update(housing).set({ status: "verified" }).where(eq(housing.id, input.id));
  await auditAdminAction(admin, "verifyHouse", "house", input.id);
  return ok();
}

export async function handleRejectHouse(admin: AdminUser, body: Record<string, unknown>) {
  const input: IdInput = { id: getInt(body, "id") };
  await db.update(housing).set({ status: "rejected" }).where(eq(housing.id, input.id));
  await auditAdminAction(admin, "rejectHouse", "house", input.id);
  return ok();
}

export async function handleResetHouse(admin: AdminUser, body: Record<string, unknown>) {
  const input: IdInput = { id: getInt(body, "id") };
  await db.update(housing).set({ status: "pending" }).where(eq(housing.id, input.id));
  await auditAdminAction(admin, "resetHouse", "house", input.id);
  return ok();
}

export async function handleViewingStatus(admin: AdminUser, body: Record<string, unknown>) {
  const input = { id: getInt(body, "id"), status: getString(body, "status", "new") };
  await db.update(viewingRequests).set({ status: input.status }).where(eq(viewingRequests.id, input.id));
  await auditAdminAction(admin, "viewingStatus", "viewing", input.id, { status: input.status });
  return ok();
}

export async function handleStoreToggleOpen(admin: AdminUser, body: Record<string, unknown>) {
  const input: IdInput = { id: getInt(body, "id") };
  const [st] = await db.select().from(stores).where(eq(stores.id, input.id));
  if (!st) return NextResponse.json({ ok: false, error: "Store not found" }, { status: 404 });
  await db.update(stores).set({ isOpen: !st.isOpen }).where(eq(stores.id, st.id));
  await auditAdminAction(admin, "storeToggleOpen", "store", st.id, { isOpen: !st.isOpen });
  return ok();
}

export async function handleStorePrepMinutes(admin: AdminUser, body: Record<string, unknown>) {
  const input = { id: getInt(body, "id"), prepMinutes: getNumber(body, "prepMinutes") };
  if (isNaN(input.prepMinutes) || input.prepMinutes < 5) return NextResponse.json({ ok: false, error: "Invalid prep time" }, { status: 400 });
  await db.update(stores).set({ prepMinutes: input.prepMinutes }).where(eq(stores.id, input.id));
  await auditAdminAction(admin, "storePrepMinutes", "store", input.id, { prepMinutes: input.prepMinutes });
  return ok();
}

export async function handleStoreDealWeight(admin: AdminUser, body: Record<string, unknown>) {
  const input = { id: getInt(body, "id"), weight: getNumber(body, "weight") };
  if (isNaN(input.weight) || input.weight < 0 || input.weight > 100) {
    return NextResponse.json({ ok: false, error: "Invalid deal weight" }, { status: 400 });
  }
  await db.update(stores).set({ dealWeight: Math.round(input.weight) }).where(eq(stores.id, input.id));
  await auditAdminAction(admin, "storeDealWeight", "store", input.id, { weight: Math.round(input.weight) });
  return ok();
}

export async function handleDealFeature(admin: AdminUser, body: Record<string, unknown>) {
  const input: IdInput = { id: getInt(body, "id") };
  const [d] = await db.select().from(deals).where(eq(deals.id, input.id));
  if (!d) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  await db.update(deals).set({ isFeatured: !d.isFeatured }).where(eq(deals.id, d.id));
  await auditAdminAction(admin, "dealFeature", "deal", d.id, { isFeatured: !d.isFeatured });
  return ok();
}

export async function handleTypeToggle(admin: AdminUser, body: Record<string, unknown>) {
  const input: IdInput = { id: getInt(body, "id") };
  const [t] = await db.select().from(businessTypes).where(eq(businessTypes.id, input.id));
  if (!t) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  await db.update(businessTypes).set({ isActive: !t.isActive }).where(eq(businessTypes.id, t.id));
  await auditAdminAction(admin, "typeToggle", "business_type", t.id, { isActive: !t.isActive });
  return ok();
}

export async function handleZoneAdd(admin: AdminUser, body: Record<string, unknown>) {
  const input = { name: getTrimmedString(body, "name") };
  const countyId = getInt(body, "countyId");
  if (input.name.length < 2) return NextResponse.json({ ok: false, error: "Zone name too short" }, { status: 400 });
  if (!countyId) return NextResponse.json({ ok: false, error: "Choose a county" }, { status: 400 });
  const [county] = await db.select().from(counties).where(eq(counties.id, countyId));
  if (!county) return NextResponse.json({ ok: false, error: "County not found" }, { status: 404 });
  const slug = slugify(input.name);
  const existing = await db.select().from(zones).where(eq(zones.slug, slug));
  if (existing[0]) return NextResponse.json({ ok: false, error: "Zone already exists" }, { status: 400 });
  const [zone] = await db
    .insert(zones)
    .values({ name: input.name, countyId, slug, description: "New zone — onboarding soon." })
    .returning();
  await auditAdminAction(admin, "zoneAdd", "zone", zone.id, { name: input.name, slug, countyId });
  return ok();
}
