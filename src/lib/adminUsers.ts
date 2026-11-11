import { and, asc, desc, eq, gte, ilike, lte, or, sql, type SQL } from "drizzle-orm";
import { users } from "@/db/schema";

/* ==========================================================================
   The admin "Users & Roles" query, in one place.

   Two traps this module exists to avoid:

   1. A column written inside a `sql` template in the SELECT list is rendered
      unqualified ("id"). Inside a subquery that silently binds to the inner
      table, so `where o.user_id = "id"` compares an order id to itself — and
      every account looks like it has one order. The correlated subquery below
      therefore spells the qualified name out: "users"."id".

   2. In a JS template literal "\D" is just "D" — the backslash is eaten by
      the language, so the regex has to be written "\\D" or Postgres strips
      the letter D instead of every non-digit.
   ========================================================================== */

export interface UserListFilters {
  q?: string;
  role?: string;
  status?: string;
  hasPassword?: string;
  verified?: string;
  joinedFrom?: string | null;
  joinedTo?: string | null;
}

export function buildUserFilters(f: UserListFilters): SQL | undefined {
  const filters: SQL[] = [];

  const q = (f.q ?? "").trim();
  if (q) {
    /* `or` is typed as possibly-undefined; every branch here is defined. */
    filters.push(
      or(
        ilike(users.name, `%${q}%`),
        ilike(users.email, `%${q}%`),
        ilike(users.phone, `%${q}%`),
        ilike(users.username, `%${q}%`)
      )!
    );
  }
  if (f.role && f.role !== "all") filters.push(sql`${users.role} = ${f.role}`);
  if (f.status && f.status !== "all") filters.push(sql`${users.status} = ${f.status}`);
  if (f.hasPassword === "yes") filters.push(sql`${users.passwordHash} is not null`);
  if (f.hasPassword === "no") filters.push(sql`${users.passwordHash} is null`);
  if (f.verified === "yes") filters.push(eq(users.isVerified, true));
  if (f.verified === "no") filters.push(eq(users.isVerified, false));
  const from = joinedFrom(f.joinedFrom);
  if (from) filters.push(gte(users.createdAt, from));
  const to = joinedTo(f.joinedTo);
  if (to) filters.push(lte(users.createdAt, to));

  return filters.length ? and(...filters) : undefined;
}

function joinedFrom(value: string | null | undefined): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function joinedTo(value: string | null | undefined): Date | null {
  const d = joinedFrom(value);
  if (!d) return null;
  /* include the whole end day */
  d.setHours(23, 59, 59, 999);
  return d;
}

export function userOrderBy(sort: string): SQL {
  switch (sort) {
    case "oldest":
      return asc(users.createdAt);
    case "name":
      return asc(users.name);
    case "lastLogin":
      return desc(sql`${users.lastLoginAt} nulls last`);
    case "orders":
      return desc(sql`(select count(*) from orders o where o.user_id = "users"."id")`);
    default:
      return desc(users.createdAt);
  }
}

/** Orders placed by an account: the user id, with the phone as the fallback
    for guest checkout and historic orders.

    The table name is spelled out because a column written inside a `sql`
    template in the SELECT list is rendered unqualified — see the note at the
    top of this file. */
export const userOrderCount = sql<number>`(
  select count(*)::int from orders o
  where o.user_id = "users"."id"
     or right(regexp_replace(o.customer_phone, '\\D', '', 'g'), 9)
        = right(regexp_replace("users"."phone", '\\D', '', 'g'), 9)
)`;

/** The same subscriber-part key, for one account's phone. */
export function phoneMatchesOrder(orderPhone: SQL, accountPhone: string): SQL {
  return sql`right(regexp_replace(${orderPhone}, '\\D', '', 'g'), 9) = right(regexp_replace(${accountPhone}, '\\D', '', 'g'), 9)`;
}
