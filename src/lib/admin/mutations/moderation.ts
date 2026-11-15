import { NextResponse } from "next/server";
import { db } from "@/db";
import { agreementVersions, consultations, listings, productReviews, storeReviews } from "@/db/schema";
import { eq } from "drizzle-orm";
import { recomputeAllStoreRatings, recomputeStoreRating } from "@/lib/reviews";
import { adminOk, auditAdminAction, type AdminUser } from "@/lib/adminApi";

const ok = () => adminOk();

export async function handleReviewModerate(admin: AdminUser, body: Record<string, unknown>) {
  const reviewId = Number(body.id);
  const hidden = Boolean(body.hidden);
  const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 300) : null;
  const [review] = await db.select().from(storeReviews).where(eq(storeReviews.id, reviewId));
  if (!review) return NextResponse.json({ ok: false, error: "Review not found" }, { status: 404 });
  await db
    .update(storeReviews)
    .set({ isHidden: hidden, flagReason: reason, moderatedBy: admin.id, moderatedAt: new Date() })
    .where(eq(storeReviews.id, reviewId));
  /* The storefront rating follows the visible reviews. */
  const rating = await recomputeStoreRating(review.storeId);
  await auditAdminAction(admin, "reviewModerate", "store_review", reviewId, {
    hidden,
    reason,
    storeId: review.storeId,
    rating: rating.rating,
  });
  return ok();
}

export async function handleProductReviewModerate(admin: AdminUser, body: Record<string, unknown>) {
  const reviewId = Number(body.id);
  const hidden = Boolean(body.hidden);
  const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 300) : null;
  const [review] = await db.select().from(productReviews).where(eq(productReviews.id, reviewId));
  if (!review) return NextResponse.json({ ok: false, error: "Review not found" }, { status: 404 });
  await db
    .update(productReviews)
    .set({ isHidden: hidden, flagReason: reason, moderatedBy: admin.id, moderatedAt: new Date() })
    .where(eq(productReviews.id, reviewId));
  await auditAdminAction(admin, "productReviewModerate", "product_review", reviewId, {
    hidden,
    reason,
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
  const version = String(body.version ?? "").trim();
  const title = String(body.title ?? "").trim();
  const text = String(body.body ?? "");
  const publish = Boolean(body.publish);
  if (!version || !title || text.trim().length < 50) {
    return NextResponse.json(
      { ok: false, error: "A version, a title and the full text are required" },
      { status: 400 }
    );
  }
  const existing = await db
    .select()
    .from(agreementVersions)
    .where(eq(agreementVersions.version, version))
    .limit(1);

  let row;
  if (existing[0]) {
    /* Editing the text of a published version would break the hash that
       signed vendors accepted, so only drafts are editable. */
    if (!existing[0].isDraft) {
      return NextResponse.json(
        { ok: false, error: "A published version cannot be edited — create a new version instead" },
        { status: 400 }
      );
    }
    [row] = await db
      .update(agreementVersions)
      .set({ title, body: text, isDraft: !publish })
      .where(eq(agreementVersions.id, existing[0].id))
      .returning();
  } else {
    [row] = await db
      .insert(agreementVersions)
      .values({ version, title, body: text, isDraft: !publish })
      .returning();
  }

  await auditAdminAction(admin, publish ? "agreementPublish" : "agreementSave", "agreement", row.id, {
    version,
    title,
    published: publish,
  });
  return NextResponse.json({ ok: true, data: { version: row.version, published: !row.isDraft } });
}

export async function handleConsultStatus(admin: AdminUser, body: Record<string, unknown>) {
  const consultId = Number(body.id);
  const status = String(body.status ?? "") as "pending" | "approved" | "rejected" | "dispensed";
  const note = body.note ? String(body.note) : undefined;

  const [c] = await db.select().from(consultations).where(eq(consultations.id, consultId));
  if (!c) return NextResponse.json({ ok: false, error: "Consultation not found" }, { status: 404 });

  const updateData: { status: typeof status; pharmacistNote?: string } = { status };
  if (note !== undefined) updateData.pharmacistNote = note;

  await db.update(consultations).set(updateData).where(eq(consultations.id, consultId));
  await auditAdminAction(admin, "consultStatus", "consultation", consultId, { status, note: note ?? null });
  return ok();
}

export async function handleListingToggle(admin: AdminUser, body: Record<string, unknown>) {
  const [l] = await db.select().from(listings).where(eq(listings.id, Number(body.id)));
  if (!l) return NextResponse.json({ ok: false, error: "Listing not found" }, { status: 404 });
  await db.update(listings).set({ isActive: !l.isActive }).where(eq(listings.id, l.id));
  await auditAdminAction(admin, "listingToggle", "listing", l.id, { isActive: !l.isActive });
  return ok();
}

export async function handleListingDelete(admin: AdminUser, body: Record<string, unknown>) {
  await db.delete(listings).where(eq(listings.id, Number(body.id)));
  await auditAdminAction(admin, "listingDelete", "listing", Number(body.id));
  return ok();
}
