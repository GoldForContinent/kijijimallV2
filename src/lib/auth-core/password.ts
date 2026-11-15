import "server-only";
import { randomBytes, randomInt, scryptSync, timingSafeEqual } from "node:crypto";

/* ==========================================================================
   Password hashing.

   scrypt ships with Node, so real accounts get real password storage without
   pulling in a native dependency. Stored format is "salt:derived", both hex.
   Demo accounts carry no hash and keep the one-tap login path.
   ========================================================================== */

const KEYLEN = 64;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, KEYLEN).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string | null): boolean {
  if (!stored) return false;
  const [salt, derived] = stored.split(":");
  if (!salt || !derived) return false;
  const expected = Buffer.from(derived, "hex");
  const actual = scryptSync(password, salt, KEYLEN);
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(expected, actual);
}

/** Kenyan numbers reach us as 0722…, +254722…, 254722… or 722…. Normalise
    them to a single canonical 0XXXXXXXXX form so lookups never miss. */

/** Secure 6-digit delivery handoff code. */
export function generateDeliveryCode(): string {
  return String(randomInt(100000, 1000000));
}


export function normalisePhone(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (digits.startsWith("254")) return "0" + digits.slice(3);
  if (digits.startsWith("0")) return digits;
  if (digits.length === 9) return "0" + digits;
  return digits;
}

export function isPasswordStrong(password: string): boolean {
  return typeof password === "string" && password.length >= 8;
}
