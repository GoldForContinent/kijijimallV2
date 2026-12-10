import { NextResponse } from "next/server";
import { db } from "@/db";
import { agreementVersions, consultations, listings, productReviews, storeReviews } from "@/db/schema";
import { eq } from "drizzle-orm";
import { recomputeAllStoreRatings, recomputeStoreRating } from "@/lib/reviews";
import { adminOk, auditAdminAction, type AdminUser } from "@/lib/adminApi";
import { getBoolean, getInt, getString, getTrimmedString, optionalString } from "./validate";

type ReviewModerateInput = { id: number; hidden: boolean; reason: string | null };
type AgreementVersionInput = { version: string; title: string; body: string; publish: boolean };
type ConsultStatusInput = { id: number; status: "pending" | "approved" | "rejected" | "dispensed"; note?: string };

const ok = () => adminOk();

export async function handleReviewModerate(admin: AdminUser, body: Record<string, unknown>) {
  const input: ReviewModerateInput = {
    id: getInt(body, "id"),
    hidden: getBoolean(body, "hidden"),
    reason: optionalString(body, "reason", { maxLen: 300 }),
  };
  const [review] = await db.select().from(storeReviews).where(eq(storeReviews.id, input.id));
  if (!review) return NextResponse.json({ ok: false, error: "Review not found" }, { status: 404 });
  await db
    .update(storeReviews)
    .set({ isHidden: input.hidden, flagReason: input.reason, moderatedBy: admin.id, moderatedAt: new Date() })
    .where(eq(storeReviews.id, input.id));
  /* The storefront rating follows the visible reviews. */
  const rating = await recomputeStoreRating(review.storeId);
  await auditAdminAction(admin, "reviewModerate", "store_review", input.id, {
    hidden: input.hidden,
    reason: input.reason,
    storeId: review.storeId,
    rating: rating.rating,
  });
  return ok();
}

export async function handleProductReviewModerate(admin: AdminUser, body: Record<string, unknown>) {
  const input: ReviewModerateInput = {
    id: getInt(body, "id"),
    hidden: getBoolean(body, "hidden"),
    reason: optionalString(body, "reason", { maxLen: 300 }),
  };
  const [review] = await db.select().from(productReviews).where(eq(productReviews.id, input.id));
  if (!review) return NextResponse.json({ ok: false, error: "Review not found" }, { status: 404 });
  await db
    .update(productReviews)
    .set({ isHidden: input.hidden, flagReason: input.reason, moderatedBy: admin.id, moderatedAt: new Date() })
    .where(eq(productReviews.id, input.id));
  await auditAdminAction(admin, "productReviewModerate", "product_review", input.id, {
    hidden: input.hidden,
    reason: input.reason,
    productId: review.productId,
  });
  return ok();
}

export async function handleRecomputeRatings(admin: AdminUser) {
  const results = await recomputeAllStoreRatings();
  await auditAdminAction(admin, "recomputeRatings", "store", null, { stores: results.length });
  return NextResponse.json({ ok: true, data: { results } });
}

export async function handleAgreementVersion(admin: AdminUser, body: Record<string, unknown>) {
  const input: AgreementVersionInput = {
    version: getTrimmedString(body, "version"),
    title: getTrimmedString(body, "title"),
    body: getString(body, "body"),
    publish: getBoolean(body, "publish"),
  };
  if (!input.version || !input.title || input.body.trim().length < 50) {
    return NextResponse.json(
      { ok: false, error: "A version, a title and the full text are required" },
      { status: 400 }
    );
  }
  const existing = await db
    .select()
    .from(agreementVersions)
    .where(eq(agreementVersions.version, input.version))
    .limit(1);

  let row;
  if (existing[0]) {
    /* Editing the text of a published version would break the hash that
       signed vendors accepted, so only drafts are editable. */
    if (!existing[0].isDraft) {
      return NextResponse.json(
        { ok: false, error: "A published version cannot be edited. Create a new version instead" },
        { status: 400 }
      );
    }
    [row] = await db
      .update(agreementVersions)
      .set({ title: input.title, body: input.body, isDraft: !input.publish })
      .where(eq(agreementVersions.id, existing[0].id))
      .returning();
  } else {
    [row] = await db
      .insert(agreementVersions)
      .values({ version: input.version, title: input.title, body: input.body, isDraft: !input.publish })
      .returning();
  }

  await auditAdminAction(admin, input.publish ? "agreementPublish" : "agreementSave", "agreement", row.id, {
    version: input.version,
    title: input.title,
    published: input.publish,
  });
  return NextResponse.json({ ok: true, data: { version: row.version, published: !row.isDraft } });
}

export async function handleConsultStatus(admin: AdminUser, body: Record<string, unknown>) {
  const input: ConsultStatusInput = {
    id: getInt(body, "id"),
    status: getString(body, "status") as ConsultStatusInput["status"],
    note: body.note ? getString(body, "note") : undefined,
  };

  const [c] = await db.select().from(consultations).where(eq(consultations.id, input.id));
  if (!c) return NextResponse.json({ ok: false, error: "Consultation not found" }, { status: 404 });

  const updateData: { status: ConsultStatusInput["status"]; pharmacistNote?: string } = { status: input.status };
  if (input.note !== undefined) updateData.pharmacistNote = input.note;

  await db.update(consultations).set(updateData).where(eq(consultations.id, input.id));
  await auditAdminAction(admin, "consultStatus", "consultation", input.id, { status: input.status, note: input.note ?? null });
  return ok();
}

export async function handleListingToggle(admin: AdminUser, body: Record<string, unknown>) {
  const input = { id: getInt(body, "id") };
  const [l] = await db.select().from(listings).where(eq(listings.id, input.id));
  if (!l) return NextResponse.json({ ok: false, error: "Listing not found" }, { status: 404 });
  await db.update(listings).set({ isActive: !l.isActive }).where(eq(listings.id, l.id));
  await auditAdminAction(admin, "listingToggle", "listing", l.id, { isActive: !l.isActive });
  return ok();
}

export async function handleListingDelete(admin: AdminUser, body: Record<string, unknown>) {
  const input = { id: getInt(body, "id") };
  await db.delete(listings).where(eq(listings.id, input.id));
  await auditAdminAction(admin, "listingDelete", "listing", input.id);
  return ok();
}
export async function handleListingSetActive(admin: AdminUser, body: Record<string, unknown>) {
  const input = { id: getInt(body, "id"), isActive: getBoolean(body, "isActive") };
  const [l] = await db.select().from(listings).where(eq(listings.id, input.id));
  if (!l) return NextResponse.json({ ok: false, error: "Listing not found" }, { status: 404 });
  await db.update(listings).set({ isActive: input.isActive }).where(eq(listings.id, l.id));
  await auditAdminAction(admin, "listingSetActive", "listing", l.id, { isActive: input.isActive, kind: l.kind, sellerUserId: l.sellerUserId ?? null });
  return ok();
}

export async function handleListingBanSeller(admin: AdminUser, body: Record<string, unknown>) {
  const input = { id: getInt(body, "id"), reason: optionalString(body, "reason", { maxLen: 300 }) };
  const [l] = await db.select().from(listings).where(eq(listings.id, input.id));
  if (!l) return NextResponse.json({ ok: false, error: "Listing not found" }, { status: 404 });
  if (!l.sellerUserId) {
    return NextResponse.json({ ok: false, error: "This listing is not tied to an account" }, { status: 400 });
  }
  const { users } = await import("@/db/schema");
  const [target] = await db.select().from(users).where(eq(users.id, l.sellerUserId));
  if (!target) return NextResponse.json({ ok: false, error: "Seller account not found" }, { status: 404 });
  if (target.id === admin.id) return NextResponse.json({ ok: false, error: "You can't ban your own account" }, { status: 400 });
  if (target.role === "admin") return NextResponse.json({ ok: false, error: "Admin accounts can't be banned from here" }, { status: 400 });
  await db.update(users).set({ status: "banned", statusReason: input.reason ?? "Banned from listing moderation", statusChangedAt: new Date(), suspendedUntil: null, sessionVersion: target.sessionVersion + 1 }).where(eq(users.id, target.id));
  // Hide all their listings immediately.
  await db.update(listings).set({ isActive: false }).where(eq(listings.sellerUserId, target.id));
  await auditAdminAction(admin, "listingBanSeller", "user", target.id, { listingId: l.id, reason: input.reason ?? null, hiddenListings: true });
  return ok();
}
