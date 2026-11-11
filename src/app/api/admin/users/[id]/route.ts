import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  adminAuditLog,
  authEvents,
  consultations,
  listings,
  notifications,
  orders,
  productReviews,
  riders,
  stores,
  storeReviews,
  users,
} from "@/db/schema";
import { and, count, desc, eq, or, sql } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

/* ==========================================================================
   One account, in full.

   Everything an admin needs when someone phones in: who they are, what they
   own, what they have ordered, what they have written, and whether they have
   been signing in successfully.
   ========================================================================== */

async function requireAdmin() {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") return null;
  return user;
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ ok: false, error: "Admins only" }, { status: 403 });

  const { id: rawId } = await params;
  const userId = Number(rawId);
  if (!Number.isInteger(userId) || userId <= 0) {
    return NextResponse.json({ ok: false, error: "Bad user id" }, { status: 400 });
  }

  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) return NextResponse.json({ ok: false, error: "Account not found" }, { status: 404 });

  /* Guest checkout predates the user link, so orders are matched by account
     id *or* by the phone on the account. */
  const orderMatch = or(
    eq(orders.userId, user.id),
    sql`right(regexp_replace(${orders.customerPhone}, '\\D', '', 'g'), 9) = right(regexp_replace(${user.phone}, '\\D', '', 'g'), 9)`
  );

  const identifiers = [user.email, user.phone, user.username].filter(
    (v): v is string => typeof v === "string" && v.length > 0
  );

  const [
    ownedStores,
    riderRow,
    orderRows,
    orderAgg,
    storeReviewRows,
    productReviewRows,
    listingRows,
    consultRows,
    notificationAgg,
    unreadAgg,
    authRows,
    auditRows,
  ] = await Promise.all([
    db.select().from(stores).where(eq(stores.ownerId, user.id)),
    db.select().from(riders).where(eq(riders.userId, user.id)),
    db
      .select({
        id: orders.id,
        orderNo: orders.orderNo,
        total: orders.total,
        status: orders.status,
        paymentStatus: orders.paymentStatus,
        paymentMethod: orders.paymentMethod,
        storeId: orders.storeId,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .where(orderMatch)
      .orderBy(desc(orders.createdAt))
      .limit(25),
    db
      .select({
        count: count(),
        spend: sql<number>`coalesce(sum(${orders.total}) filter (where ${orders.status} <> 'cancelled' and ${orders.status} <> 'rejected'), 0)::int`,
      })
      .from(orders)
      .where(orderMatch),
    db.select().from(storeReviews).where(eq(storeReviews.customerPhone, user.phone)),
    db.select().from(productReviews).where(eq(productReviews.customerPhone, user.phone)),
    db.select().from(listings).where(eq(listings.sellerUserId, user.id)),
    db.select().from(consultations).where(eq(consultations.userId, user.id)),
    db.select({ n: count() }).from(notifications).where(eq(notifications.userId, user.id)),
    db
      .select({ n: count() })
      .from(notifications)
      .where(and(eq(notifications.userId, user.id), eq(notifications.isRead, false))),
    db
      .select({
        id: authEvents.id,
        identifier: authEvents.identifier,
        ip: authEvents.ip,
        success: authEvents.success,
        createdAt: authEvents.createdAt,
      })
      .from(authEvents)
      .where(
        identifiers.length
          ? or(...identifiers.map((i) => eq(authEvents.identifier, i)))
          : undefined
      )
      .orderBy(desc(authEvents.createdAt))
      .limit(20),
    db
      .select({
        id: adminAuditLog.id,
        actorName: adminAuditLog.actorName,
        action: adminAuditLog.action,
        meta: adminAuditLog.meta,
        createdAt: adminAuditLog.createdAt,
      })
      .from(adminAuditLog)
      .where(and(eq(adminAuditLog.targetType, "user"), eq(adminAuditLog.targetId, user.id)))
      .orderBy(desc(adminAuditLog.createdAt))
      .limit(20),
  ]);

  return NextResponse.json({
    ok: true,
    data: {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        username: user.username,
        role: user.role,
        status: user.status,
        statusReason: user.statusReason,
        suspendedUntil: user.suspendedUntil,
        isVerified: user.isVerified,
        mustChangePassword: user.mustChangePassword,
        hasPassword: !!user.passwordHash,
        lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
        failedLoginCount: user.failedLoginCount,
        createdAt: user.createdAt.toISOString(),
        anonymisedAt: user.anonymisedAt?.toISOString() ?? null,
      },
      stores: ownedStores.map((s) => ({
        id: s.id,
        name: s.name,
        slug: s.slug,
        status: s.status,
        isVerified: s.isVerified,
        isOpen: s.isOpen,
        createdAt: s.createdAt.toISOString(),
      })),
      rider: riderRow[0]
        ? {
            id: riderRow[0].id,
            name: riderRow[0].name,
            phone: riderRow[0].phone,
            isActive: riderRow[0].isActive,
            jobsCount: riderRow[0].jobsCount,
          }
        : null,
      orders: {
        total: Number(orderAgg?.[0]?.count ?? 0),
        spend: Number(orderAgg?.[0]?.spend ?? 0),
        rows: orderRows.map((o) => ({
          ...o,
          createdAt: o.createdAt.toISOString(),
        })),
      },
      reviews: {
        store: storeReviewRows.map((r) => ({
          id: r.id,
          storeId: r.storeId,
          rating: r.rating,
          comment: r.comment,
          isHidden: r.isHidden,
          createdAt: r.createdAt.toISOString(),
        })),
        product: productReviewRows.map((r) => ({
          id: r.id,
          productId: r.productId,
          rating: r.rating,
          comment: r.comment,
          isHidden: r.isHidden,
          createdAt: r.createdAt.toISOString(),
        })),
      },
      listings: listingRows.map((l) => ({
        id: l.id,
        title: l.title,
        kind: l.kind,
        price: l.price,
        isActive: l.isActive,
        createdAt: l.createdAt.toISOString(),
      })),
      consultations: consultRows.map((c) => ({
        id: c.id,
        kind: c.kind,
        status: c.status,
        createdAt: c.createdAt.toISOString(),
      })),
      notifications: {
        total: Number(notificationAgg?.[0]?.n ?? 0),
        unread: Number(unreadAgg?.[0]?.n ?? 0),
      },
      logins: authRows.map((e) => ({
        id: e.id,
        identifier: e.identifier,
        ip: e.ip,
        success: e.success,
        createdAt: e.createdAt.toISOString(),
      })),
      audit: auditRows.map((a) => ({
        id: a.id,
        actorName: a.actorName,
        action: a.action,
        meta: a.meta,
        createdAt: a.createdAt.toISOString(),
      })),
    },
  });
}
