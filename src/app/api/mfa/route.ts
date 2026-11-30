import { NextResponse } from "next/server";
import { and, count, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { mfaRecoveryCodes, users } from "@/db/schema";
import {
  encodeSession,
  getSessionUser,
  sessionCookie,
  sessionMaxAge,
  type SessionUser,
} from "@/lib/session";
import { generateRecoveryCodes, hashRecoveryCode } from "@/lib/auth-core/mfa";
import { rejectCrossSite } from "@/lib/csrf";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store, max-age=0" };

const bad = (error: string, status = 400) =>
  NextResponse.json({ ok: false, error }, { status, headers: noStore });

function json(data: Record<string, unknown>) {
  return NextResponse.json({ ok: true, data }, { headers: noStore });
}

function reissueSession(res: NextResponse, user: SessionUser, version: number) {
  const cookie = sessionCookie(
    encodeSession(user.id, version, true),
    sessionMaxAge(user.role, true)
  );
  res.cookies.set(cookie.name, cookie.value, cookie.options);
  return res;
}

/** Current MFA state for the signed-in admin. */
export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") return bad("Admin access required.", 403);
  if (!user.authUserId) {
    return json({ linked: false, enrolled: false, factors: [], recoveryRemaining: 0 });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const [{ data: factorData }, { data: aalData }, [remaining]] = await Promise.all([
      supabase.auth.mfa.listFactors(),
      supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
      db
        .select({ n: count() })
        .from(mfaRecoveryCodes)
        .where(and(eq(mfaRecoveryCodes.userId, user.id), isNull(mfaRecoveryCodes.usedAt))),
    ]);

    const factors = (factorData?.all ?? [])
      .filter((factor) => factor.status === "verified")
      .map((factor) => ({
        id: factor.id,
        type: factor.factor_type,
        name: factor.friendly_name ?? "Authenticator app",
      }));

    return json({
      linked: true,
      enrolled: factors.length > 0,
      currentLevel: aalData?.currentLevel ?? null,
      factors,
      recoveryRemaining: Number(remaining?.n ?? 0),
    });
  } catch {
    return bad("MFA status is temporarily unavailable.", 503);
  }
}

interface MfaBody {
  action?: string;
  factorId?: string;
  code?: string;
}

export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;

  const user = await getSessionUser();
  if (!user || user.role !== "admin") return bad("Admin access required.", 403);
  if (!user.authUserId) {
    return bad("This admin account is not linked to Supabase, so MFA cannot be enabled.", 400);
  }

  let body: MfaBody;
  try {
    body = await req.json();
  } catch {
    return bad("Bad request");
  }

  const supabase = await createSupabaseServerClient();

  if (body.action === "enroll") {
    if (!user.email) return bad("Add an email address to this admin account first.", 400);
    try {
      const { data: existing } = await supabase.auth.mfa.listFactors();
      for (const factor of existing?.all ?? []) {
        if (factor.status === "verified") {
          return bad("MFA is already enabled. Disable it before enrolling again.", 409);
        }
        /* Clean up an abandoned setup so only one QR is outstanding. */
        await supabase.auth.mfa.unenroll({ factorId: factor.id });
      }

      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "PataKaribu admin",
      });
      if (error || !data) {
        return bad(error?.message ?? "Could not start MFA setup.", 400);
      }
      return json({
        factorId: data.id,
        qrCode: data.totp.qr_code,
        secret: data.totp.secret,
        uri: data.totp.uri,
      });
    } catch {
      return bad("MFA setup is temporarily unavailable.", 503);
    }
  }

  if (body.action === "verify") {
    const factorId = (body.factorId ?? "").trim();
    const code = (body.code ?? "").trim();
    if (!factorId || !code) return bad("Scan the QR code and enter the 6-digit code.");

    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
      if (error) return bad("That code didn't work. Check your app and try again.", 400);
    } catch {
      return bad("MFA verification is temporarily unavailable.", 503);
    }

    const recoveryCodes = generateRecoveryCodes();
    await db.delete(mfaRecoveryCodes).where(eq(mfaRecoveryCodes.userId, user.id));
    await db.insert(mfaRecoveryCodes).values(
      recoveryCodes.map((code) => ({ userId: user.id, codeHash: hashRecoveryCode(code) }))
    );

    const nextVersion = (user.sessionVersion ?? 0) + 1;
    await db
      .update(users)
      .set({ sessionVersion: nextVersion, failedLoginCount: 0 })
      .where(eq(users.id, user.id));

    const res = NextResponse.json(
      { ok: true, data: { recoveryCodes } },
      { headers: noStore }
    );
    return reissueSession(res, user, nextVersion);
  }

  if (body.action === "regenerate-recovery") {
    try {
      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal?.currentLevel !== "aal2") {
        return bad("Verify your authenticator code before generating new recovery codes.", 403);
      }
    } catch {
      return bad("MFA status is temporarily unavailable.", 503);
    }

    const recoveryCodes = generateRecoveryCodes();
    await db.delete(mfaRecoveryCodes).where(eq(mfaRecoveryCodes.userId, user.id));
    await db.insert(mfaRecoveryCodes).values(
      recoveryCodes.map((code) => ({ userId: user.id, codeHash: hashRecoveryCode(code) }))
    );
    return json({ recoveryCodes });
  }

  if (body.action === "disable") {
    try {
      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal?.currentLevel !== "aal2") {
        return bad("Verify your authenticator code before turning MFA off.", 403);
      }

      const { data: factorData, error: listError } = await supabase.auth.mfa.listFactors();
      if (listError) return bad(listError.message, 400);

      for (const factor of factorData?.all ?? []) {
        if (factor.status !== "verified") continue;
        const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
        if (error) return bad(error.message, 400);
      }
    } catch {
      return bad("MFA is temporarily unavailable.", 503);
    }

    await db.delete(mfaRecoveryCodes).where(eq(mfaRecoveryCodes.userId, user.id));
    const nextVersion = (user.sessionVersion ?? 0) + 1;
    await db
      .update(users)
      .set({ sessionVersion: nextVersion })
      .where(eq(users.id, user.id));

    const res = NextResponse.json({ ok: true, data: { enrolled: false } }, { headers: noStore });
    return reissueSession(res, user, nextVersion);
  }

  return bad("Unknown action");
}
