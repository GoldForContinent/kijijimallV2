import { describe, expect, it } from "vitest";
import {
  accessTokenAal,
  generateRecoveryCodes,
  hashRecoveryCode,
  hasVerifiedMfaFactor,
  normaliseRecoveryCode,
  recoveryCodeMatches,
} from "../src/lib/auth-core/mfa";

describe("admin MFA recovery codes", () => {
  it("generates distinct, well-formed single-use codes", () => {
    const codes = generateRecoveryCodes();
    expect(codes).toHaveLength(8);
    expect(new Set(codes).size).toBe(8);
    for (const code of codes) {
      expect(code).toMatch(/^[A-Z2-9]{5}-[A-Z2-9]{5}$/);
      expect(code).not.toMatch(/[IO01]/);
    }
  });

  it("accepts spaces, dashes and lower case when normalising", () => {
    expect(normaliseRecoveryCode("abcde-fghjk")).toBe("ABCDEFGHJK");
    expect(normaliseRecoveryCode("ABCDE FGHJK")).toBe("ABCDEFGHJK");
  });

  it("hashes only the normalised code and matches in constant time", () => {
    const code = "ABCDE-FGHJK";
    const hash = hashRecoveryCode(code);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(hashRecoveryCode("abcde fghjk")).toBe(hash);
    expect(recoveryCodeMatches("abcde-fghjk", hash)).toBe(true);
    expect(recoveryCodeMatches("ABCDE-FGHJL", hash)).toBe(false);
    expect(recoveryCodeMatches("", hash)).toBe(false);
  });

  it("detects a verified factor and ignores unverified ones", () => {
    expect(hasVerifiedMfaFactor(null)).toBe(false);
    expect(hasVerifiedMfaFactor({ factors: [] })).toBe(false);
    expect(hasVerifiedMfaFactor({ factors: [{ status: "unverified" }] })).toBe(false);
    expect(hasVerifiedMfaFactor({ factors: [{ status: "verified" }] })).toBe(true);
  });
});

describe("Supabase assurance level", () => {
  const token = (payload: Record<string, unknown>) =>
    `header.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.signature`;

  it("reads the aal claim from an access token", () => {
    expect(accessTokenAal(token({ aal: "aal1", sub: "abc" }))).toBe("aal1");
    expect(accessTokenAal(token({ aal: "aal2" }))).toBe("aal2");
  });

  it("returns null for a missing, malformed or claim-less token", () => {
    expect(accessTokenAal(null)).toBeNull();
    expect(accessTokenAal("not-a-jwt")).toBeNull();
    expect(accessTokenAal(token({ sub: "abc" }))).toBeNull();
  });
});
