import { NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { count, sql } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";
import { buildUserFilters, userOrderBy, userOrderCount } from "@/lib/adminUsers";

export const dynamic = "force-dynamic";

/* ==========================================================================
   User management list.

   Everything is filtered and counted in SQL — the old dashboard loaded every
   row of every table into the browser. This endpoint pages, searches and
   summarises the accounts, which is what the User Management tab needs.
   ========================================================================== */

const MAX_PAGE_SIZE = 100;
const DEFAULT_PAGE_SIZE = 25;

async function requireAdmin() {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") return null;
  return user;
}

export async function GET(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ ok: false, error: "Admins only" }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();
  const role = (searchParams.get("role") ?? "").trim();
  const status = (searchParams.get("status") ?? "").trim();
  const hasPassword = (searchParams.get("hasPassword") ?? "").trim();
  const verified = (searchParams.get("verified") ?? "").trim();
  const joinedFrom = searchParams.get("joinedFrom");
  const joinedTo = searchParams.get("joinedTo");
  const sort = (searchParams.get("sort") ?? "newest").trim();
  const page = Math.max(1, Number(searchParams.get("page") ?? 1) || 1);
  const pageSize = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, Number(searchParams.get("pageSize") ?? DEFAULT_PAGE_SIZE) || DEFAULT_PAGE_SIZE)
  );
  const offset = (page - 1) * pageSize;

  const where = buildUserFilters({
    q,
    role,
    status,
    hasPassword,
    verified,
    joinedFrom,
    joinedTo,
  });
  const orderBy = userOrderBy(sort);

  const query = db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      phone: users.phone,
      username: users.username,
      role: users.role,
      status: users.status,
      statusReason: users.statusReason,
      suspendedUntil: users.suspendedUntil,
      isVerified: users.isVerified,
      mustChangePassword: users.mustChangePassword,
      lastLoginAt: users.lastLoginAt,
      failedLoginCount: users.failedLoginCount,
      createdAt: users.createdAt,
      anonymisedAt: users.anonymisedAt,
      /* orders placed by this account — the link is the user id, with the
         phone as the fallback for guest checkout and historic orders */
      orderCount: userOrderCount,
      hasPassword: sql<boolean>`(${users.passwordHash} is not null)`,
    })
    .from(users)
    .where(where)
    .orderBy(orderBy)
    .limit(pageSize)
    .offset(offset);

  if (process.env.DEBUG_SQL) console.log("[admin/users] SQL:", query.toSQL().sql);

  const rows = await query;

  const [totalRow] = await db.select({ n: count() }).from(users).where(where);
  const total = Number(totalRow?.n ?? 0);

  /* ---------- CSV export (same filters, every matching row) ---------- */
  if (searchParams.get("export") === "csv") {
    const all = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        phone: users.phone,
        username: users.username,
        role: users.role,
        status: users.status,
        isVerified: users.isVerified,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(where)
      .orderBy(orderBy)
      .limit(10000);

    const header = [
      "id",
      "name",
      "email",
      "phone",
      "username",
      "role",
      "status",
      "verified",
      "last_login",
      "joined",
    ];
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [header.join(",")].concat(
      all.map((row) =>
        [
          row.id,
          row.name,
          row.email,
          row.phone,
          row.username,
          row.role,
          row.status,
          row.isVerified ? "yes" : "no",
          row.lastLoginAt ? row.lastLoginAt.toISOString() : "",
          row.createdAt.toISOString(),
        ]
          .map(esc)
          .join(",")
      )
    );

    return new NextResponse(lines.join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="kijijimall-users-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  }

  /* ---------- headline numbers for the whole account base ---------- */
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [summaryRow] = await db
    .select({
      total: count(),
      active: sql<number>`coalesce(count(*) filter (where ${users.status} = 'active'), 0)::int`,
      suspended: sql<number>`coalesce(count(*) filter (where ${users.status} = 'suspended'), 0)::int`,
      banned: sql<number>`coalesce(count(*) filter (where ${users.status} = 'banned'), 0)::int`,
      deleted: sql<number>`coalesce(count(*) filter (where ${users.status} = 'deleted'), 0)::int`,
      noPassword: sql<number>`coalesce(count(*) filter (where ${users.passwordHash} is null), 0)::int`,
      verified: sql<number>`coalesce(count(*) filter (where ${users.isVerified}), 0)::int`,
      newThisWeek: sql<number>`coalesce(count(*) filter (where ${users.createdAt} >= ${weekAgo}), 0)::int`,
    })
    .from(users);

  return NextResponse.json({
    ok: true,
    data: {
      rows: rows.map((r) => ({
        ...r,
        lastLoginAt: r.lastLoginAt ? r.lastLoginAt.toISOString() : null,
        suspendedUntil: r.suspendedUntil ? r.suspendedUntil.toISOString() : null,
        createdAt: r.createdAt.toISOString(),
        anonymisedAt: r.anonymisedAt ? r.anonymisedAt.toISOString() : null,
      })),
      total,
      page,
      pageSize,
      pages: Math.max(1, Math.ceil(total / pageSize)),
      summary: {
        total: Number(summaryRow?.total ?? 0),
        active: Number(summaryRow?.active ?? 0),
        suspended: Number(summaryRow?.suspended ?? 0),
        banned: Number(summaryRow?.banned ?? 0),
        deleted: Number(summaryRow?.deleted ?? 0),
        noPassword: Number(summaryRow?.noPassword ?? 0),
        verified: Number(summaryRow?.verified ?? 0),
        newThisWeek: Number(summaryRow?.newThisWeek ?? 0),
      },
    },
  });
}
