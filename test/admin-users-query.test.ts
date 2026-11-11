import { describe, expect, it } from "vitest";
import { drizzle } from "drizzle-orm/pg-proxy";
import { users } from "@/db/schema";
import { buildUserFilters, userOrderBy, userOrderCount } from "@/lib/adminUsers";

/* The admin users list is assembled by hand in SQL, so it gets its own
   regression tests: a column written inside a `sql` template in the SELECT
   list renders unqualified, which silently rebinds a correlated subquery to
   the inner table. */

const db = drizzle(async () => ({ rows: [] as unknown[][] }));

describe("admin users query", () => {
  it("qualifies the correlated subquery so it cannot bind to the inner table", () => {
    const sqlText = db.select({ id: users.id, orderCount: userOrderCount }).from(users).toSQL().sql;
    expect(sqlText).toContain('"users"."id"');
    expect(sqlText).not.toMatch(/o\.user_id = "id"/);
  });

  it("keeps the backslash in the non-digit regex", () => {
    const sqlText = db.select({ id: users.id, orderCount: userOrderCount }).from(users).toSQL().sql;
    /* "\D" in a JS template literal is just "D" — the regex must be "\\D". */
    expect(sqlText).toContain("'\\D'");
    expect(sqlText).not.toContain("'D'");
  });

  it("searches across name, email, phone and username", () => {
    const where = buildUserFilters({ q: "ada" });
    const query = db.select({ id: users.id }).from(users).where(where);
    expect(query.toSQL().sql).toContain("ilike");
    expect(query.toSQL().params).toContain("%ada%");
  });

  it("filters by role, status, password and verification", () => {
    const where = buildUserFilters({
      role: "vendor",
      status: "suspended",
      hasPassword: "no",
      verified: "no",
    });
    const sqlText = db.select({ id: users.id }).from(users).where(where).toSQL().sql;
    expect(sqlText).toContain('"users"."role"');
    expect(sqlText).toContain('"users"."status"');
    expect(sqlText).toContain('"users"."password_hash" is null');
    expect(sqlText).toContain('"users"."is_verified" =');
  });

  it("sorts by order count with a qualified reference", () => {
    const sqlText = db.select({ id: users.id }).from(users).orderBy(userOrderBy("orders")).toSQL().sql;
    expect(sqlText).toContain('"users"."id"');
  });

  it("has no filter when nothing is set", () => {
    expect(buildUserFilters({})).toBeUndefined();
  });
});
