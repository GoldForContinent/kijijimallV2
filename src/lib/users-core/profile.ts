import { and, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getSessionUser } from "@/lib/session";
import { normalisePhone } from "@/lib/auth";
import { ageFromDob, isSex, isValidEmail, MIN_AGE, normaliseEmail } from "@/lib/identity";

export type ProfileResult =
  | { ok: false; status: number; error: string }
  | { ok: true; data: { user: any } };

export async function getMyProfile(): Promise<ProfileResult> {
  const me = await getSessionUser();
  if (!me) return { ok: false, status: 401, error: "Sign in to view your profile." };
  return {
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
  };
}

export async function updateMyProfile(body: Record<string, unknown>): Promise<ProfileResult> {
  const me = await getSessionUser();
  if (!me) return { ok: false, status: 401, error: "Sign in to update your profile." };

  const name = String((body.name ?? me.name) as string).trim();
  const email = normaliseEmail(String((body.email ?? me.email ?? "") as string));
  const phone = normalisePhone(String((body.phone ?? me.phone) as string));
  const sex = body.sex !== undefined ? body.sex : me.sex;
  const dateOfBirth = String((body.dateOfBirth ?? me.dateOfBirth ?? "") as string).trim();

  if (name.length < 2) return { ok: false, status: 400, error: "Tell us your name." };
  if (!email) return { ok: false, status: 400, error: "Add an email address — you'll use it to sign in." };
  if (!isValidEmail(email)) return { ok: false, status: 400, error: "That email doesn't look right." };
  if (phone.length < 10) return { ok: false, status: 400, error: "Enter a valid phone number, e.g. 0722 123 456." };
  if (!isSex(sex)) return { ok: false, status: 400, error: "Select your sex." };
  const age = ageFromDob(dateOfBirth);
  if (age === null) return { ok: false, status: 400, error: "Enter a valid date of birth." };
  if (age < MIN_AGE) return { ok: false, status: 403, error: `You must be ${MIN_AGE} or older to use PataKaribu.` };
  if (age > 120) return { ok: false, status: 400, error: "That date of birth doesn't look right." };

  const [emailTaken, phoneTaken] = await Promise.all([
    db.select({ id: users.id }).from(users).where(and(ne(users.id, me.id), eq(users.email, email))),
    db.select({ id: users.id }).from(users).where(and(ne(users.id, me.id), eq(users.phone, phone))),
  ]);
  if (emailTaken[0]) return { ok: false, status: 409, error: "Another account already uses that email." };
  if (phoneTaken[0]) return { ok: false, status: 409, error: "Another account already uses that phone number." };

  const [updated] = await db
    .update(users)
    .set({ name, email, phone, sex, dateOfBirth })
    .where(eq(users.id, me.id))
    .returning();

  return {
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
  };
}
