import "server-only";
import { createHash, randomInt, timingSafeEqual } from "node:crypto";

/* ==========================================================================
   Admin MFA helpers.

   TOTP factors live in Supabase Auth. The app only needs to read factor
   status, check the session's assurance level, and manage the backup codes
   that keep a lost phone from locking the only admin out.
   ========================================================================== */

const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const RECOVERY_GROUP_LENGTH = 5;
const RECOVERY_GROUPS = 2;

export const RECOVERY_CODE_COUNT = 8;

/** High-entropy codes such as "ABCDE-FGHJK". Ambiguous characters are omitted. */
export function generateRecoveryCodes(count = RECOVERY_CODE_COUNT): string[] {
  const codes = new Set<string>();
  while (codes.size < count) {
    let raw = "";
    for (let i = 0; i < RECOVERY_GROUP_LENGTH * RECOVERY_GROUPS; i += 1) {
      raw += RECOVERY_ALPHABET[randomInt(RECOVERY_ALPHABET.length)];
    }
    codes.add(`${raw.slice(0, RECOVERY_GROUP_LENGTH)}-${raw.slice(RECOVERY_GROUP_LENGTH)}`);
  }
  return [...codes];
}

/** Ignore case, spaces and dashes, so a typed code still matches. */
export function normaliseRecoveryCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function hashRecoveryCode(code: string): string {
  return createHash("sha256").update(normaliseRecoveryCode(code)).digest("hex");
}

export function recoveryCodeMatches(code: string, storedHash: string): boolean {
  const actual = Buffer.from(hashRecoveryCode(code), "hex");
  const expected = Buffer.from(storedHash, "hex");
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

interface FactorLike {
  status?: string | null;
  factor_type?: string | null;
}

/** True once the Supabase user has at least one verified MFA factor. */
export function hasVerifiedMfaFactor(
  user: { factors?: FactorLike[] | null } | null | undefined
): boolean {
  return (user?.factors ?? []).some((factor) => factor.status === "verified");
}

/**
 * Read the `aal` claim from a Supabase access token without a network call.
 * "aal1" means password only, "aal2" means an MFA factor was verified.
 */
export function accessTokenAal(accessToken: string | null | undefined): string | null {
  if (!accessToken) return null;
  const part = accessToken.split(".")[1];
  if (!part) return null;
  try {
    const payload = JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as {
      aal?: unknown;
    };
    return typeof payload.aal === "string" ? payload.aal : null;
  } catch {
    return null;
  }
}
