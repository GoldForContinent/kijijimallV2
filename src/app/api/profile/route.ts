import { NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { and, eq, ne } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";
import { normalisePhone } from "@/lib/auth";
import {
  ageFromDob,
  isSex,
  isValidEmail,
  MIN_AGE,
  normaliseEmail,
} from "@/lib/identity";
import { rejectCrossSite } from "@/lib/csrf";

export const dynamic = "force-dynamic";

interface Body {
  name?: string;
  phone?: string;
  email?: string;
  sex?: string;
  dateOfBirth?: string;
}

const bad = (error: string, status = 400) =>
  NextResponse.json({ ok: false, error }, { status });

export async function GET() {
  const me = await getSessionUser();
  if (!me) return bad("Sign in to view your profile.", 401);
  return NextResponse.json({
    ok: true,
    data: {
      user: {
        id: me.id,
        name: me.name,
        email: me.email,
        phone: me.phone,
        sex: me.sex,
        dateOfBirth: me.dateOfBirth,
        role: me.role,
      },
    },
  });
}

export async function PATCH(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const me = await getSessionUser();
  if (!me) return bad("Sign in to update your profile.", 401);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return bad("Bad request");
  }

  const name = (body.name ?? me.name).trim();
  const email = normaliseEmail(body.email ?? me.email ?? "");
  const phone = normalisePhone(body.phone ?? me.phone);
  const sex = body.sex !== undefined ? body.sex : me.sex;
  const dateOfBirth = (body.dateOfBirth ?? me.dateOfBirth ?? "").trim();

  if (name.length < 2) return bad("Tell us your name.");
  if (!email) return bad("Add an email address — you'll use it to sign in.");
  if (!isValidEmail(email)) return bad("That email doesn't look right.");
  if (phone.length < 10) return bad("Enter a valid phone number, e.g. 0722 123 456.");
  if (!isSex(sex)) return bad("Select your sex.");
  const age = ageFromDob(dateOfBirth);
  if (age === null) return bad("Enter a valid date of birth.");
  if (age < MIN_AGE) return bad(`You must be ${MIN_AGE} or older to use KijijiMall.`, 403);
  if (age > 120) return bad("That date of birth doesn't look right.");

  const [emailTaken, phoneTaken] = await Promise.all([
    db
      .select({ id: users.id })
      .from(users)
      .where(and(ne(users.id, me.id), eq(users.email, email))),
    db
      .select({ id: users.id })
      .from(users)
      .where(and(ne(users.id, me.id), eq(users.phone, phone))),
  ]);
  if (emailTaken[0]) return bad("Another account already uses that email.", 409);
  if (phoneTaken[0]) return bad("Another account already uses that phone number.", 409);

  const [updated] = await db
    .update(users)
    .set({ name, email, phone, sex, dateOfBirth })
    .where(eq(users.id, me.id))
    .returning();

  return NextResponse.json({
    ok: true,
    data: {
      user: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        phone: updated.phone,
        sex: updated.sex,
        dateOfBirth: updated.dateOfBirth,
        role: updated.role,
      },
    },
  });
}
