import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  adminAuditLog,
  codSettlements,
  orderPayments,
  orders,
  productReviews,
  riders,
  stores,
  storeReviews,
  users,
  vendorFeeLedger,
} from "@/db/schema";
import { and, asc, count, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

/* ==========================================================================
   Paginated + aggregated admin data.

   The main admin endpoint (/api/admin) still returns the whole dashboard in
   one payload so the existing 14 tabs keep working. This endpoint is the
   foundation for the tabs that will not scale that way: it pages, filters and
   counts in the database instead of shipping every row to the browser.

   Admin only. Every list is filtered server-side and capped.
   ========================================================================== */

const MAX_PAGE_SIZE = 100;
const DEFAULT_PAGE_SIZE = 25;

async function requireAdmin() {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") return null;
  return user;
}

type Filter = SQL | undefined;

function likeFilter(value: string | null, columns: SQL[]): Filter {
  const q = (value ?? "").trim();
  if (!q || columns.length === 0) return undefined;
  return or(...columns.map((c) => ilike(c, `%${q}%`)));
}

export async function GET(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ ok: false, error: "Admins only" }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const resource = (searchParams.get("resource") ?? "").toLowerCase();
  const page = Math.max(1, Number(searchParams.get("page") ?? 1) || 1);
  const pageSize = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, Number(searchParams.get("pageSize") ?? DEFAULT_PAGE_SIZE) || DEFAULT_PAGE_SIZE)
  );
  const q = searchParams.get("q");
  const status = searchParams.get("status");
  const storeId = Number(searchParams.get("storeId") ?? 0);
  const offset = (page - 1) * pageSize;

  /* ---------------- aggregates ---------------- */
  if (resource === "overview") {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [orderAgg] = await db
      .select({
        total: count(),
        gmv: sql<number>`coalesce(sum(${orders.total}), 0)::int`,
        feesEarned: sql<number>`coalesce(sum(${orders.platformFee}) filter (where ${orders.paymentStatus} = 'paid'), 0)::int`,
        deliveredPaid: sql<number>`coalesce(sum(${orders.total}) filter (where ${orders.status} = 'delivered' and ${orders.paymentStatus} = 'paid'), 0)::int`,
        todayOrders: sql<number>`coalesce(count(*) filter (where ${orders.createdAt} >= ${today}), 0)::int`,
      })
      .from(orders);

    const [pendingPayouts] = await db
      .select({
        amount: sql<number>`coalesce(sum(${vendorFeeLedger.platformFee}) filter (where ${vendorFeeLedger.status} in ('accrued','disputed')), 0)::int`,
      })
      .from(vendorFeeLedger);

    const [codCollected] = await db
      .select({
        amount: sql<number>`coalesce(sum(${orders.total}) filter (where ${orders.status} = 'delivered' and ${orders.paymentMethod} = 'cod'), 0)::int`,
      })
      .from(orders);

    const [codSettled] = await db
      .select({ amount: sql<number>`coalesce(sum(${codSettlements.amount}), 0)::int` })
      .from(codSettlements);

    const [storeAgg] = await db
      .select({
        total: count(),
        open: sql<number>`coalesce(count(*) filter (where ${stores.isOpen}), 0)::int`,
      })
      .from(stores);

    const [userAgg] = await db
      .select({
        total: count(),
        active: sql<number>`coalesce(count(*) filter (where ${users.status} = 'active'), 0)::int`,
        disabled: sql<number>`coalesce(count(*) filter (where ${users.status} <> 'active'), 0)::int`,
      })
      .from(users);

    return NextResponse.json({
      ok: true,
      data: {
        orders: {
          total: Number(orderAgg?.total ?? 0),
          today: Number(orderAgg?.todayOrders ?? 0),
          gmv: Number(orderAgg?.gmv ?? 0),
          deliveredAndPaid: Number(orderAgg?.deliveredPaid ?? 0),
        },
        platformFeesEarned: Number(orderAgg?.feesEarned ?? 0),
        pendingPayouts: Number(pendingPayouts?.amount ?? 0),
        cod: {
          collected: Number(codCollected?.amount ?? 0),
          settled: Number(codSettled?.amount ?? 0),
          outstanding: Math.max(
            0,
            Number(codCollected?.amount ?? 0) - Number(codSettled?.amount ?? 0)
          ),
        },
        stores: {
          total: Number(storeAgg?.total ?? 0),
          open: Number(storeAgg?.open ?? 0),
        },
        users: {
          total: Number(userAgg?.total ?? 0),
          active: Number(userAgg?.active ?? 0),
          disabled: Number(userAgg?.disabled ?? 0),
        },
      },
    });
  }

  /* ---------------- paged lists ---------------- */
  let rows: unknown[] = [];
  let total = 0;

  const paging = async <T>(
    fetchRows: (limit: number, offset: number) => Promise<T[]>,
    fetchCount: () => Promise<number>
  ) => {
    rows = (await fetchRows(pageSize, offset)) as unknown[];
    total = await fetchCount();
  };

  switch (resource) {
    case "orders": {
      const where = and(
        status ? sql`${orders.status} = ${status}` : undefined,
        likeFilter(q, [
          sql`${orders.orderNo}`,
          sql`${orders.customerName}`,
          sql`${orders.customerPhone}`,
        ])
      );
      await paging(
        async (limit, off) =>
          db
            .select({
              id: orders.id,
              orderNo: orders.orderNo,
              customerName: orders.customerName,
              customerPhone: orders.customerPhone,
              status: orders.status,
              paymentStatus: orders.paymentStatus,
              paymentMethod: orders.paymentMethod,
              total: orders.total,
              platformFee: orders.platformFee,
              storeId: orders.storeId,
              storeName: stores.name,
              userId: orders.userId,
              createdAt: orders.createdAt,
            })
            .from(orders)
            .leftJoin(stores, eq(orders.storeId, stores.id))
            .where(where)
            .orderBy(desc(orders.createdAt))
            .limit(limit)
            .offset(off),
        async () => {
          const [c] = await db.select({ n: count() }).from(orders).where(where);
          return Number(c?.n ?? 0);
        }
      );
      break;
    }

    case "users": {
      const where = and(
        status ? sql`${users.status} = ${status}` : undefined,
        likeFilter(q, [sql`${users.name}`, sql`${users.phone}`, sql`${users.email}`, sql`${users.username}`])
      );
      await paging(
        async (limit, off) =>
          db
            .select({
              id: users.id,
              name: users.name,
              email: users.email,
              phone: users.phone,
              username: users.username,
              role: users.role,
              status: users.status,
              statusReason: users.statusReason,
              lastLoginAt: users.lastLoginAt,
              failedLoginCount: users.failedLoginCount,
              createdAt: users.createdAt,
            })
            .from(users)
            .where(where)
            .orderBy(desc(users.createdAt))
            .limit(limit)
            .offset(off),
        async () => {
          const [c] = await db.select({ n: count() }).from(users).where(where);
          return Number(c?.n ?? 0);
        }
      );
      break;
    }

    case "audit": {
      const where = likeFilter(q, [
        sql`${adminAuditLog.actorName}`,
        sql`${adminAuditLog.action}`,
        sql`${adminAuditLog.targetType}`,
      ]);
      await paging(
        async (limit, off) =>
          db
            .select({
              id: adminAuditLog.id,
              actorId: adminAuditLog.actorId,
              actorName: adminAuditLog.actorName,
              action: adminAuditLog.action,
              targetType: adminAuditLog.targetType,
              targetId: adminAuditLog.targetId,
              meta: adminAuditLog.meta,
              createdAt: adminAuditLog.createdAt,
            })
            .from(adminAuditLog)
            .where(where)
            .orderBy(desc(adminAuditLog.createdAt))
            .limit(limit)
            .offset(off),
        async () => {
          const [c] = await db.select({ n: count() }).from(adminAuditLog).where(where);
          return Number(c?.n ?? 0);
        }
      );
      break;
    }

    case "payments": {
      const where = and(
        status ? eq(orderPayments.status, status) : undefined,
        likeFilter(q, [sql`${orderPayments.providerRef}`])
      );
      await paging(
        async (limit, off) =>
          db
            .select({
              id: orderPayments.id,
              orderId: orderPayments.orderId,
              orderNo: orders.orderNo,
              provider: orderPayments.provider,
              method: orderPayments.method,
              amount: orderPayments.amount,
              status: orderPayments.status,
              providerRef: orderPayments.providerRef,
              createdAt: orderPayments.createdAt,
              updatedAt: orderPayments.updatedAt,
            })
            .from(orderPayments)
            .leftJoin(orders, eq(orderPayments.orderId, orders.id))
            .where(where)
            .orderBy(desc(orderPayments.createdAt))
            .limit(limit)
            .offset(off),
        async () => {
          const [c] = await db.select({ n: count() }).from(orderPayments).where(where);
          return Number(c?.n ?? 0);
        }
      );
      break;
    }

    case "reviews": {
      const where = and(
        storeId > 0 ? eq(storeReviews.storeId, storeId) : undefined,
        status ? eq(storeReviews.isHidden, status === "hidden") : undefined,
        likeFilter(q, [sql`${storeReviews.customerName}`, sql`${storeReviews.comment}`])
      );
      await paging(
        async (limit, off) =>
          db
            .select({
              id: storeReviews.id,
              storeId: storeReviews.storeId,
              orderId: storeReviews.orderId,
              customerName: storeReviews.customerName,
              rating: storeReviews.rating,
              comment: storeReviews.comment,
              isVerified: storeReviews.isVerified,
              isHidden: storeReviews.isHidden,
              flagReason: storeReviews.flagReason,
              createdAt: storeReviews.createdAt,
            })
            .from(storeReviews)
            .where(where)
            .orderBy(desc(storeReviews.createdAt))
            .limit(limit)
            .offset(off),
        async () => {
          const [c] = await db.select({ n: count() }).from(storeReviews).where(where);
          return Number(c?.n ?? 0);
        }
      );
      break;
    }

    case "product-reviews": {
      const where = and(
        storeId > 0 ? eq(productReviews.storeId, storeId) : undefined,
        status ? eq(productReviews.isHidden, status === "hidden") : undefined,
        likeFilter(q, [sql`${productReviews.customerName}`, sql`${productReviews.comment}`])
      );
      await paging(
        async (limit, off) =>
          db
            .select({
              id: productReviews.id,
              productId: productReviews.productId,
              storeId: productReviews.storeId,
              orderId: productReviews.orderId,
              customerName: productReviews.customerName,
              rating: productReviews.rating,
              comment: productReviews.comment,
              isVerified: productReviews.isVerified,
              isHidden: productReviews.isHidden,
              flagReason: productReviews.flagReason,
              createdAt: productReviews.createdAt,
            })
            .from(productReviews)
            .where(where)
            .orderBy(desc(productReviews.createdAt))
            .limit(limit)
            .offset(off),
        async () => {
          const [c] = await db.select({ n: count() }).from(productReviews).where(where);
          return Number(c?.n ?? 0);
        }
      );
      break;
    }

    case "riders": {
      const where = and(
        status ? eq(riders.isActive, status === "active") : undefined,
        likeFilter(q, [sql`${riders.name}`, sql`${riders.phone}`])
      );
      await paging(
        async (limit, off) =>
          db
            .select({
              id: riders.id,
              name: riders.name,
              phone: riders.phone,
              zoneId: riders.zoneId,
              isActive: riders.isActive,
              jobsCount: riders.jobsCount,
              userId: riders.userId,
            })
            .from(riders)
            .where(where)
            .orderBy(asc(riders.name))
            .limit(limit)
            .offset(off),
        async () => {
          const [c] = await db.select({ n: count() }).from(riders).where(where);
          return Number(c?.n ?? 0);
        }
      );
      break;
    }

    default:
      return NextResponse.json(
        { ok: false, error: "Unknown resource. Try orders, users, audit, payments, reviews, product-reviews, riders or overview." },
        { status: 400 }
      );
  }

  return NextResponse.json({
    ok: true,
    data: {
      rows,
      total,
      page,
      pageSize,
      pages: Math.max(1, Math.ceil(total / pageSize)),
    },
  });
}
