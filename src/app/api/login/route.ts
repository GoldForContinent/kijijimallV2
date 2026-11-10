import { NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq, or } from "drizzle-orm";
import { normalisePhone, verifyPassword } from "@/lib/auth";
import { normaliseEmail } from "@/lib/identity";
import { encodeSession, sessionCookie } from "@/lib/session";

export const dynamic = "force-dynamic";

/* One-tap demo sign-in is OFF unless DEMO_LOGIN=true, and it can never hand
   out an admin session even when enabled. */
const demoLoginEnabled = () => process.env.DEMO_LOGIN === "true";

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
    const cookie = sessionCookie("", 0);
    res.cookies.set(cookie.name, cookie.value, cookie.options);
    return res;
  }

  /* ---------- demo one-tap (seeded accounts, no password) ----------
     Opt-in only, and admins are explicitly excluded: demo mode must never be
     a route to the admin console. */
  if (body.userId !== undefined) {
    if (!demoLoginEnabled()) return bad("Demo sign-in is disabled.", 403);
    const id = Number(body.userId);
    if (!Number.isInteger(id) || id <= 0) return bad("Unknown account");
    const rows = await db.select().from(users).where(eq(users.id, id));
    const demoUser = rows[0];
    if (!demoUser || demoUser.role === "admin") return bad("Unknown account");
    return withSession(demoUser);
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
    /* Same message whether the account exists or not — stops account enumeration. */
    if (!user) return bad("Those details don't match an account.", 401);

    /* Demo accounts have no hash. If demo mode is on, point at the buttons;
       otherwise answer exactly like "no such account" so the response can't
       be used to enumerate users. */
    if (!user.passwordHash) {
      if (demoLoginEnabled()) {
        return bad("This is a demo account — use the demo sign-in buttons below.", 403);
      }
      return bad("Those details don't match an account.", 401);
    }

    if (!verifyPassword(body.password ?? "", user.passwordHash)) {
      return bad("Those details don't match an account.", 401);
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
  const cookie = sessionCookie(encodeSession(user.id));
  res.cookies.set(cookie.name, cookie.value, cookie.options);
  return res;
}
