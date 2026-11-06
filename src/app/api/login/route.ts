import { NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq, or } from "drizzle-orm";
import { normalisePhone, verifyPassword } from "@/lib/auth";
import { normaliseEmail } from "@/lib/identity";

export const dynamic = "force-dynamic";

interface Body {
  action?: string;
  /** demo one-tap path */
  userId?: number;
  /** real credential path — email, phone number or username */
  identifier?: string;
  password?: string;
}

const bad = (error: string, status = 400) =>
  NextResponse.json({ ok: false, error }, { status });

export async function POST(req: Request) {
  let body: Body;
  try {
    body = await req.json();
  } catch {
    return bad("Bad request");
  }

  if (body.action === "logout") {
    const res = NextResponse.json({ ok: true });
    res.cookies.set("km_user", "", { path: "/", maxAge: 0 });
    return res;
  }

  /* ---------- demo one-tap (seeded accounts, no password) ---------- */
  if (body.userId !== undefined) {
    const id = Number(body.userId);
    if (!Number.isInteger(id) || id <= 0) return bad("Unknown account");
    const rows = await db.select().from(users).where(eq(users.id, id));
    if (!rows[0]) return bad("Unknown account");
    return withSession(rows[0]);
  }

  /* ---------- email / phone / username + password ---------- */
  if (body.action === "login" || body.identifier) {
    const raw = (body.identifier ?? "").trim();
    if (!raw) return bad("Enter your email, phone number or username.");

    const rows = raw.includes("@")
      ? await db.select().from(users).where(eq(users.email, normaliseEmail(raw))).limit(1)
      : await db
          .select()
          .from(users)
          .where(or(eq(users.phone, normalisePhone(raw)), eq(users.username, raw.toLowerCase())))
          .limit(1);

    const user = rows[0];
    if (!user) return bad("We couldn't find an account with those details.", 401);

    /* demo accounts have no hash — an explicit password can't be checked,
       so guide the user back to the one-tap list */
    if (!user.passwordHash) {
      return bad(
        "This is a demo account — use the demo sign-in buttons below, or create your own account.",
        403
      );
    }

    if (!verifyPassword(body.password ?? "", user.passwordHash)) {
      return bad("Wrong password. Try again.", 401);
    }

    return withSession(user);
  }

  return bad("Unknown action");
}

function withSession(user: typeof users.$inferSelect) {
  const res = NextResponse.json({
    ok: true,
    data: { user: { id: user.id, name: user.name, role: user.role } },
  });
  res.cookies.set("km_user", String(user.id), {
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    httpOnly: true,
  });
  return res;
}
