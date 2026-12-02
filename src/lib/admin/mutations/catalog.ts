import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  businessTypes,
  counties,
  deals,
  housing,
  stores,
  viewingRequests,
  zones,
  BUSINESS_GROUPS,
  FLOW_TYPES,
  type BusinessGroup,
  type FlowType,
} from "@/db/schema";
import { and, eq, ne } from "drizzle-orm";
import { slugify } from "@/lib/utils";
import { adminOk, auditAdminAction, type AdminUser } from "@/lib/adminApi";
import {
  bad,
  getBoolean,
  getInt,
  getNumber,
  getString,
  getTrimmedString,
  optionalString,
  requireString,
} from "./validate";

type IdInput = { id: number };
type StoreBadge = "licensed" | "verified";

const ok = () => adminOk();

interface BusinessTypeInput {
  name: string;
  slug: string;
  icon: string;
  group: BusinessGroup;
  flowType: FlowType;
  blurb: string | null;
  sortOrder: number;
  isActive: boolean;
  starterCategories: string[];
}

function parseBusinessTypeInput(
  body: Record<string, unknown>
): { ok: true; value: BusinessTypeInput } | { ok: false; response: NextResponse } {
  const name = requireString(body, "name", { minLen: 2, maxLen: 60, message: "Business type name too short" });
  if (!name.ok) return name;

  const requestedSlug = requireString(body, "slug", { maxLen: 80, fallback: slugify(name.value) });
  if (!requestedSlug.ok) return requestedSlug;
  const slug = slugify(requestedSlug.value) || slugify(name.value) || `type-${Date.now()}`;

  const requestedGroup = requireString(body, "group", { fallback: "shop" });
  if (!requestedGroup.ok) return requestedGroup;
  if (!BUSINESS_GROUPS.includes(requestedGroup.value as BusinessGroup)) {
    return bad("Choose a valid business group.");
  }

  const requestedFlow = requireString(body, "flowType", { fallback: "shop" });
  if (!requestedFlow.ok) return requestedFlow;
  if (!FLOW_TYPES.includes(requestedFlow.value as FlowType)) {
    return bad("Choose a valid dashboard flow.");
  }

  const icon = requireString(body, "icon", { maxLen: 40, fallback: "store" });
  if (!icon.ok) return icon;

  const sortOrder = getInt(body, "sortOrder", 0);
  const starterCategories = Array.isArray(body.starterCategories)
    ? body.starterCategories
        .filter((value): value is string => typeof value === "string")
        .map((value) => value.trim())
        .filter(Boolean)
        .slice(0, 16)
    : [];

  return {
    ok: true as const,
    value: {
      name: name.value,
      slug,
      icon: icon.value || "store",
      group: requestedGroup.value as BusinessGroup,
      flowType: requestedFlow.value as FlowType,
      blurb: optionalString(body, "blurb", { maxLen: 180 }),
      sortOrder: Number.isFinite(sortOrder) ? Math.min(9999, Math.max(0, sortOrder)) : 0,
      isActive: getBoolean(body, "isActive", true),
      starterCategories,
    } satisfies BusinessTypeInput,
  };
}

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

export async function handleTypeAdd(admin: AdminUser, body: Record<string, unknown>) {
  const parsed = parseBusinessTypeInput(body);
  if (!parsed.ok) return parsed.response;
  const input = parsed.value;

  const existing = await db.select({ id: businessTypes.id }).from(businessTypes).where(eq(businessTypes.slug, input.slug));
  if (existing[0]) return NextResponse.json({ ok: false, error: "That URL name is already in use." }, { status: 409 });

  const [created] = await db.insert(businessTypes).values(input).returning();
  await auditAdminAction(admin, "typeAdd", "business_type", created.id, {
    name: input.name,
    slug: input.slug,
    icon: input.icon,
    group: input.group,
    flowType: input.flowType,
    sortOrder: input.sortOrder,
    isActive: input.isActive,
  });
  return ok();
}

export async function handleTypeUpdate(admin: AdminUser, body: Record<string, unknown>) {
  const id = getInt(body, "id");
  if (!Number.isInteger(id) || id <= 0) return bad("Invalid business type").response;
  const parsed = parseBusinessTypeInput(body);
  if (!parsed.ok) return parsed.response;
  const input = parsed.value;

  const [existing] = await db.select().from(businessTypes).where(eq(businessTypes.id, id));
  if (!existing) return NextResponse.json({ ok: false, error: "Business type not found" }, { status: 404 });
  const clash = await db
    .select({ id: businessTypes.id })
    .from(businessTypes)
    .where(and(ne(businessTypes.id, id), eq(businessTypes.slug, input.slug)));
  if (clash[0]) return NextResponse.json({ ok: false, error: "That URL name is already in use." }, { status: 409 });

  await db.update(businessTypes).set(input).where(eq(businessTypes.id, id));
  await auditAdminAction(admin, "typeUpdate", "business_type", id, {
    name: input.name,
    slug: input.slug,
    icon: input.icon,
    group: input.group,
    flowType: input.flowType,
    sortOrder: input.sortOrder,
    isActive: input.isActive,
  });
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
    .values({ name: input.name, countyId, slug, description: "New zone. Onboarding soon." })
    .returning();
  await auditAdminAction(admin, "zoneAdd", "zone", zone.id, { name: input.name, slug, countyId });
  return ok();
}
