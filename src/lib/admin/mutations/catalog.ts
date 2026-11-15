import { NextResponse } from "next/server";
import { db } from "@/db";
import { businessTypes, deals, housing, stores, viewingRequests, zones } from "@/db/schema";
import { eq } from "drizzle-orm";
import { slugify } from "@/lib/utils";
import { adminOk, auditAdminAction, type AdminUser } from "@/lib/adminApi";

const ok = () => adminOk();

export async function handleVerifyStore(admin: AdminUser, body: Record<string, unknown>) {
  const badge = body.badge === "licensed" ? "licensed" : "verified";
  await db
    .update(stores)
    .set({ isVerified: true, status: "approved", badge })
    .where(eq(stores.id, Number(body.id)));
  await auditAdminAction(admin, "verifyStore", "store", Number(body.id), { badge });
  return ok();
}

export async function handleRejectStore(admin: AdminUser, body: Record<string, unknown>) {
  await db
    .update(stores)
    .set({ isVerified: false, status: "rejected" })
    .where(eq(stores.id, Number(body.id)));
  await auditAdminAction(admin, "rejectStore", "store", Number(body.id));
  return ok();
}

export async function handleResetStore(admin: AdminUser, body: Record<string, unknown>) {
  await db
    .update(stores)
    .set({ isVerified: false, status: "pending" })
    .where(eq(stores.id, Number(body.id)));
  await auditAdminAction(admin, "resetStore", "store", Number(body.id));
  return ok();
}

export async function handleVerifyHouse(admin: AdminUser, body: Record<string, unknown>) {
  await db.update(housing).set({ status: "verified" }).where(eq(housing.id, Number(body.id)));
  await auditAdminAction(admin, "verifyHouse", "house", Number(body.id));
  return ok();
}

export async function handleRejectHouse(admin: AdminUser, body: Record<string, unknown>) {
  await db.update(housing).set({ status: "rejected" }).where(eq(housing.id, Number(body.id)));
  await auditAdminAction(admin, "rejectHouse", "house", Number(body.id));
  return ok();
}

export async function handleResetHouse(admin: AdminUser, body: Record<string, unknown>) {
  await db.update(housing).set({ status: "pending" }).where(eq(housing.id, Number(body.id)));
  await auditAdminAction(admin, "resetHouse", "house", Number(body.id));
  return ok();
}

export async function handleViewingStatus(admin: AdminUser, body: Record<string, unknown>) {
  const id = Number(body.id);
  const status = String(body.status ?? "new");
  await db.update(viewingRequests).set({ status }).where(eq(viewingRequests.id, id));
  await auditAdminAction(admin, "viewingStatus", "viewing", id, { status });
  return ok();
}

export async function handleStoreToggleOpen(admin: AdminUser, body: Record<string, unknown>) {
  const [st] = await db.select().from(stores).where(eq(stores.id, Number(body.id)));
  if (!st) return NextResponse.json({ ok: false, error: "Store not found" }, { status: 404 });
  await db.update(stores).set({ isOpen: !st.isOpen }).where(eq(stores.id, st.id));
  await auditAdminAction(admin, "storeToggleOpen", "store", st.id, { isOpen: !st.isOpen });
  return ok();
}

export async function handleStorePrepMinutes(admin: AdminUser, body: Record<string, unknown>) {
  const id = Number(body.id);
  const prepMinutes = Number(body.prepMinutes);
  if (isNaN(prepMinutes) || prepMinutes < 5) return NextResponse.json({ ok: false, error: "Invalid prep time" }, { status: 400 });
  await db.update(stores).set({ prepMinutes }).where(eq(stores.id, id));
  await auditAdminAction(admin, "storePrepMinutes", "store", id, { prepMinutes });
  return ok();
}

export async function handleDealFeature(admin: AdminUser, body: Record<string, unknown>) {
  const [d] = await db.select().from(deals).where(eq(deals.id, Number(body.id)));
  if (!d) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  await db.update(deals).set({ isFeatured: !d.isFeatured }).where(eq(deals.id, d.id));
  await auditAdminAction(admin, "dealFeature", "deal", d.id, { isFeatured: !d.isFeatured });
  return ok();
}

export async function handleTypeToggle(admin: AdminUser, body: Record<string, unknown>) {
  const [t] = await db.select().from(businessTypes).where(eq(businessTypes.id, Number(body.id)));
  if (!t) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  await db.update(businessTypes).set({ isActive: !t.isActive }).where(eq(businessTypes.id, t.id));
  await auditAdminAction(admin, "typeToggle", "business_type", t.id, { isActive: !t.isActive });
  return ok();
}

export async function handleZoneAdd(admin: AdminUser, body: Record<string, unknown>) {
  const name = String(body.name ?? "").trim();
  if (name.length < 2) return NextResponse.json({ ok: false, error: "Zone name too short" }, { status: 400 });
  const slug = slugify(name);
  const existing = await db.select().from(zones).where(eq(zones.slug, slug));
  if (existing[0]) return NextResponse.json({ ok: false, error: "Zone already exists" }, { status: 400 });
  const [zone] = await db
    .insert(zones)
    .values({ name, slug, description: "New zone — onboarding soon." })
    .returning();
  await auditAdminAction(admin, "zoneAdd", "zone", zone.id, { name, slug });
  return ok();
}
