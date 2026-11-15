import { NextResponse } from "next/server";
import { and, count, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { hashPassword, isPasswordStrong, normalisePhone } from "@/lib/auth";
import { isValidEmail, normaliseEmail } from "@/lib/identity";
import { adminOk, auditAdminAction, type AdminUser } from "@/lib/adminApi";

const ok = () => adminOk();

export async function handleUserStatus(admin: AdminUser, body: Record<string, unknown>) {
  const userId = Number(body.id);
  const next = String(body.status ?? "");
  if (!["active", "suspended", "banned"].includes(next)) {
    return NextResponse.json({ ok: false, error: "Pick a valid status" }, { status: 400 });
  }
  const [target] = await db.select().from(users).where(eq(users.id, userId));
  if (!target) return NextResponse.json({ ok: false, error: "Account not found" }, { status: 404 });
  if (target.id === admin.id) {
    return NextResponse.json({ ok: false, error: "You can't change your own status" }, { status: 400 });
  }
  if (target.role === "admin" && next !== "active") {
    const [otherAdmins] = await db
      .select({ n: count() })
      .from(users)
      .where(and(eq(users.role, "admin"), eq(users.status, "active"), sql`${users.id} <> ${userId}`));
    if (Number(otherAdmins?.n ?? 0) === 0) {
      return NextResponse.json(
        { ok: false, error: "This is the last active admin — promote another admin first" },
        { status: 400 }
      );
    }
  }
  const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 300) : null;
  /* An optional end date: a suspension that lifts itself. */
  const days = Number(body.days ?? 0);
  const suspendedUntil =
    next === "suspended" && Number.isFinite(days) && days > 0
      ? new Date(Date.now() + days * 24 * 60 * 60 * 1000)
      : null;
  await db
    .update(users)
    .set({
      status: next as "active" | "suspended" | "banned",
      statusReason: reason,
      statusChangedAt: new Date(),
      suspendedUntil,
      /* Locking an account signs it out of every device immediately. */
      sessionVersion: next === "active" ? target.sessionVersion : target.sessionVersion + 1,
    })
    .where(eq(users.id, userId));
  await auditAdminAction(admin, "userStatus", "user", userId, {
    status: next,
    reason,
    from: target.status,
    until: suspendedUntil ? suspendedUntil.toISOString() : null,
  });
  return ok();
}

export async function handleUserEdit(admin: AdminUser, body: Record<string, unknown>) {
  const userId = Number(body.id);
  const [target] = await db.select().from(users).where(eq(users.id, userId));
  if (!target) return NextResponse.json({ ok: false, error: "Account not found" }, { status: 404 });

  const patch: Partial<typeof users.$inferInsert> = {};

  if (typeof body.name === "string" && body.name.trim()) {
    const name = body.name.trim();
    if (name.length < 2) {
      return NextResponse.json({ ok: false, error: "Name is too short" }, { status: 400 });
    }
    patch.name = name;
  }

  if (typeof body.email === "string" && body.email.trim()) {
    const email = normaliseEmail(body.email);
    if (!isValidEmail(email)) {
      return NextResponse.json({ ok: false, error: "That email doesn't look right" }, { status: 400 });
    }
    const [taken] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.email, email), sql`${users.id} <> ${userId}`));
    if (taken) {
      return NextResponse.json({ ok: false, error: "That email is on another account" }, { status: 409 });
    }
    patch.email = email;
  }

  if (typeof body.phone === "string" && body.phone.trim()) {
    const phone = normalisePhone(body.phone);
    if (phone.length < 10) {
      return NextResponse.json({ ok: false, error: "That phone number doesn't look right" }, { status: 400 });
    }
    /* Same key the unique index uses: 0722… and +254722… are one person. */
    const [taken] = await db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          sql`right(regexp_replace(${users.phone}, '\\D', '', 'g'), 9) = right(regexp_replace(${phone}, '\\D', '', 'g'), 9)`,
          sql`${users.id} <> ${userId}`
        )
      );
    if (taken) {
      return NextResponse.json(
        { ok: false, error: "That phone number is on another account" },
        { status: 409 }
      );
    }
    patch.phone = phone;
  }

  if (typeof body.username === "string" && body.username.trim()) {
    const username = body.username.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,30}$/.test(username)) {
      return NextResponse.json(
        { ok: false, error: "Username needs 3–30 characters (letters, numbers, underscore)" },
        { status: 400 }
      );
    }
    const [taken] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.username, username), sql`${users.id} <> ${userId}`));
    if (taken) {
      return NextResponse.json({ ok: false, error: "That username is taken" }, { status: 409 });
    }
    patch.username = username;
  }

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ ok: false, error: "Nothing to change" }, { status: 400 });
  }

  await db.update(users).set(patch).where(eq(users.id, userId));
  await auditAdminAction(admin, "userEdit", "user", userId, {
    fields: Object.keys(patch),
    before: {
      name: target.name,
      email: target.email,
      phone: target.phone,
      username: target.username,
    },
  });
  return ok();
}

export async function handleUserRole(admin: AdminUser, body: Record<string, unknown>) {
  const userId = Number(body.id);
  const role = String(body.role ?? "");
  if (!["customer", "vendor", "rider", "admin", "landlord"].includes(role)) {
    return NextResponse.json({ ok: false, error: "Pick a valid role" }, { status: 400 });
  }
  const [target] = await db.select().from(users).where(eq(users.id, userId));
  if (!target) return NextResponse.json({ ok: false, error: "Account not found" }, { status: 404 });
  if (target.id === admin.id) {
    return NextResponse.json({ ok: false, error: "You can't change your own role" }, { status: 400 });
  }
  if (target.role === "admin" && role !== "admin") {
    const [otherAdmins] = await db
      .select({ n: count() })
      .from(users)
      .where(and(eq(users.role, "admin"), eq(users.status, "active"), sql`${users.id} <> ${userId}`));
    if (Number(otherAdmins?.n ?? 0) === 0) {
      return NextResponse.json(
        { ok: false, error: "This is the last active admin — promote another admin first" },
        { status: 400 }
      );
    }
  }
  await db
    .update(users)
    .set({ role: role as "customer" | "vendor" | "rider" | "admin" | "landlord" })
    .where(eq(users.id, userId));
  await auditAdminAction(admin, "userRole", "user", userId, { from: target.role, to: role });
  return ok();
}

export async function handleUserVerify(admin: AdminUser, body: Record<string, unknown>) {
  const userId = Number(body.id);
  const verified = Boolean(body.verified);
  const [target] = await db.select().from(users).where(eq(users.id, userId));
  if (!target) return NextResponse.json({ ok: false, error: "Account not found" }, { status: 404 });
  await db
    .update(users)
    .set({
      isVerified: verified,
      verifiedAt: verified ? new Date() : null,
      verifiedBy: verified ? admin.id : null,
    })
    .where(eq(users.id, userId));
  await auditAdminAction(admin, "userVerify", "user", userId, { verified, from: target.isVerified });
  return ok();
}

export async function handleUserPasswordReset(admin: AdminUser, body: Record<string, unknown>) {
  const userId = Number(body.id);
  const password = String(body.password ?? "");
  if (!isPasswordStrong(password)) {
    return NextResponse.json(
      { ok: false, error: "Temporary password needs at least 8 characters" },
      { status: 400 }
    );
  }
  const [target] = await db.select().from(users).where(eq(users.id, userId));
  if (!target) return NextResponse.json({ ok: false, error: "Account not found" }, { status: 404 });
  if (target.id === admin.id) {
    return NextResponse.json(
      { ok: false, error: "You can't reset your own password from here" },
      { status: 400 }
    );
  }
  await db
    .update(users)
    .set({
      passwordHash: hashPassword(password),
      mustChangePassword: true,
      failedLoginCount: 0,
      sessionVersion: target.sessionVersion + 1,
    })
    .where(eq(users.id, userId));
  await auditAdminAction(admin, "userPasswordReset", "user", userId, {
    mustChangePassword: true,
    sessionsRevoked: true,
  });
  return ok();
}

export async function handleUserAnonymise(admin: AdminUser, body: Record<string, unknown>) {
  const userId = Number(body.id);
  const [target] = await db.select().from(users).where(eq(users.id, userId));
  if (!target) return NextResponse.json({ ok: false, error: "Account not found" }, { status: 404 });
  if (target.id === admin.id) {
    return NextResponse.json({ ok: false, error: "You can't anonymise your own account" }, { status: 400 });
  }
  if (target.role === "admin") {
    const [otherAdmins] = await db
      .select({ n: count() })
      .from(users)
      .where(and(eq(users.role, "admin"), eq(users.status, "active"), sql`${users.id} <> ${userId}`));
    if (Number(otherAdmins?.n ?? 0) === 0) {
      return NextResponse.json(
        { ok: false, error: "This is the last active admin — promote another admin first" },
        { status: 400 }
      );
    }
  }
  /* A phone that cannot be dialled and cannot collide with a real
     subscriber number. */
  const anonPhone = `9${String(userId).padStart(8, "0")}`;
  await db
    .update(users)
    .set({
      name: "Deleted account",
      email: `deleted-${userId}@deleted.invalid`,
      username: `deleted_${userId}`,
      phone: anonPhone,
      sex: "prefer_not_to_say",
      dateOfBirth: null,
      passwordHash: null,
      status: "deleted",
      statusReason: "Anonymised by admin",
      statusChangedAt: new Date(),
      suspendedUntil: null,
      isVerified: false,
      verifiedAt: null,
      mustChangePassword: false,
      sessionVersion: target.sessionVersion + 1,
      anonymisedAt: new Date(),
      deletedAt: new Date(),
    })
    .where(eq(users.id, userId));
  await auditAdminAction(admin, "userAnonymise", "user", userId, {
    from: { name: target.name, email: target.email, phone: target.phone },
  });
  return ok();
}

export async function handleUserDelete(admin: AdminUser, body: Record<string, unknown>) {
  const userId = Number(body.id);
  const [target] = await db.select().from(users).where(eq(users.id, userId));
  if (!target) return NextResponse.json({ ok: false, error: "Account not found" }, { status: 404 });
  if (target.id === admin.id) {
    return NextResponse.json({ ok: false, error: "You can't delete your own account" }, { status: 400 });
  }
  if (target.role === "admin") {
    const [otherAdmins] = await db
      .select({ n: count() })
      .from(users)
      .where(and(eq(users.role, "admin"), eq(users.status, "active"), sql`${users.id} <> ${userId}`));
    if (Number(otherAdmins?.n ?? 0) === 0) {
      return NextResponse.json(
        { ok: false, error: "This is the last active admin — promote another admin first" },
        { status: 400 }
      );
    }
  }
  /* History that belongs to orders stays: orders.user_id is set to NULL by
     the foreign key, and the customer name/phone on the order is left
     alone so the books still balance. */
  await db.delete(users).where(eq(users.id, userId));
  await auditAdminAction(admin, "userDelete", "user", userId, {
    name: target.name,
    role: target.role,
  });
  return ok();
}

export async function handleUserBulk(admin: AdminUser, body: Record<string, unknown>) {
  const ids = Array.isArray(body.ids) ? body.ids.map(Number).filter((n) => Number.isInteger(n) && n > 0) : [];
  const op = String(body.op ?? "");
  if (ids.length === 0) {
    return NextResponse.json({ ok: false, error: "Pick at least one account" }, { status: 400 });
  }
  if (ids.length > 200) {
    return NextResponse.json({ ok: false, error: "Do at most 200 accounts at a time" }, { status: 400 });
  }
  /* Never touch the admin running the action, and never leave the
     platform without an active admin. */
  const targets = await db.select().from(users).where(inArray(users.id, ids));
  const safe = targets.filter((t) => t.id !== admin.id);
  const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 300) : null;

  if (op === "suspend" || op === "ban") {
    const days = Number(body.days ?? 0);
    const suspendedUntil =
      op === "suspend" && Number.isFinite(days) && days > 0
        ? new Date(Date.now() + days * 24 * 60 * 60 * 1000)
        : null;
    for (const t of safe) {
      if (t.role === "admin") continue;
      await db
        .update(users)
        .set({
          status: op === "suspend" ? "suspended" : "banned",
          statusReason: reason,
          statusChangedAt: new Date(),
          suspendedUntil,
          sessionVersion: t.sessionVersion + 1,
        })
        .where(eq(users.id, t.id));
      await auditAdminAction(admin, op === "suspend" ? "userSuspendBulk" : "userBanBulk", "user", t.id, {
        reason,
        until: suspendedUntil ? suspendedUntil.toISOString() : null,
      });
    }
  } else if (op === "restore") {
    for (const t of safe) {
      await db
        .update(users)
        .set({ status: "active", statusReason: null, suspendedUntil: null, statusChangedAt: new Date() })
        .where(eq(users.id, t.id));
      await auditAdminAction(admin, "userRestoreBulk", "user", t.id, { from: t.status });
    }
  } else if (op === "verify" || op === "unverify") {
    const verified = op === "verify";
    for (const t of safe) {
      await db
        .update(users)
        .set({
          isVerified: verified,
          verifiedAt: verified ? new Date() : null,
          verifiedBy: verified ? admin.id : null,
        })
        .where(eq(users.id, t.id));
      await auditAdminAction(admin, verified ? "userVerifyBulk" : "userUnverifyBulk", "user", t.id, {});
    }
  } else {
    return NextResponse.json({ ok: false, error: "Unknown bulk action" }, { status: 400 });
  }

  return NextResponse.json({ ok: true, data: { affected: safe.length, skipped: ids.length - safe.length } });
}
