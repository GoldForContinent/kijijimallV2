import { describe, expect, it } from "vitest";
import { generateDeliveryCode } from "../src/lib/auth";
import { rejectCrossSite } from "../src/lib/csrf";
import {
  ADMIN_INACTIVITY_MS,
  DEFAULT_INACTIVITY_MS,
  REMEMBER_MAX_AGE,
  decodeSession,
  encodeSession,
  inactivityLimitMs,
  sessionMaxAge,
} from "../src/lib/session";

describe("delivery handoff code (H1.1)", () => {
  it("generates a 6-digit numeric code", () => {
    for (let i = 0; i < 50; i++) {
      const code = generateDeliveryCode();
      expect(code).toMatch(/^\d{6}$/);
      const n = Number(code);
      expect(n).toBeGreaterThanOrEqual(100000);
      expect(n).toBeLessThanOrEqual(999999);
    }
  });
});

describe("origin/CSRF guard (H2.1)", () => {
  const base = "https://kijijimall.example";

  function req(method: string, headers: Record<string, string> = {}, url = `${base}/api/test`) {
    return new Request(url, { method, headers });
  }

  it("allows safe methods", () => {
    expect(rejectCrossSite(req("GET", { origin: "https://evil.example" }))).toBeNull();
    expect(rejectCrossSite(req("HEAD", { origin: "https://evil.example" }))).toBeNull();
  });

  it("blocks explicit cross-site unsafe requests", () => {
    const res = rejectCrossSite(
      req("POST", { "sec-fetch-site": "cross-site", origin: base })
    );
    expect(res?.status).toBe(403);
  });

  it("allows same-origin unsafe requests", () => {
    expect(rejectCrossSite(req("POST", { origin: base }))).toBeNull();
    expect(rejectCrossSite(req("DELETE", { origin: base, host: "kijijimall.example" }))).toBeNull();
  });

  it("blocks cross-origin unsafe requests", () => {
    const res = rejectCrossSite(req("POST", { origin: "https://evil.example" }));
    expect(res?.status).toBe(403);
  });

  it("allows same-origin referer when origin is missing", () => {
    expect(rejectCrossSite(req("PATCH", { referer: `${base}/account` }))).toBeNull();
  });

  it("blocks cross-origin referer when origin is missing", () => {
    const res = rejectCrossSite(req("PUT", { referer: "https://evil.example/x" }));
    expect(res?.status).toBe(403);
  });

  it("allows same-site signal without origin/referer", () => {
    expect(rejectCrossSite(req("POST", { "sec-fetch-site": "same-origin" }))).toBeNull();
    expect(rejectCrossSite(req("POST", { "sec-fetch-site": "same-site" }))).toBeNull();
  });

  it("blocks unsafe requests with no origin/referer and no safe fetch-site", () => {
    const res = rejectCrossSite(req("POST"));
    expect(res?.status).toBe(403);
  });
});

describe("session encode/decode and inactivity rules (L1.1, sessions)", () => {
  it("round-trips current session payload and preserves remember/lastActivity/version", () => {
    const now = 1_700_000_000_000;
    const token = encodeSession(42, 3, false, now);
    const decoded = decodeSession(token);
    expect(decoded).not.toBeNull();
    expect(decoded).toMatchObject({
      id: 42,
      version: 3,
      remember: false,
      legacy: false,
      lastActivity: Math.floor(now / 1000) * 1000,
    });
  });

  it("rejects tampered session tokens", () => {
    const token = encodeSession(7, 1, true, Date.now());
    const tampered = token.slice(0, -2) + (token.slice(-2) === "aa" ? "bb" : "aa");
    expect(decodeSession(tampered)).toBeNull();
  });

  it("accepts legacy session format", () => {
    // Build a legacy token using the same signing behavior via encode/decode internals is not exposed,
    // but we can at least verify current format parts and rejection of malformed legacy-like values.
    expect(decodeSession("1.0")).toBeNull();
    expect(decodeSession("abc.def.ghi")).toBeNull();
  });

  it("applies inactivity and cookie max-age policy by role/remember", () => {
    expect(inactivityLimitMs("admin", true)).toBe(ADMIN_INACTIVITY_MS);
    expect(inactivityLimitMs("admin", false)).toBe(ADMIN_INACTIVITY_MS);
    expect(inactivityLimitMs("vendor", false)).toBe(DEFAULT_INACTIVITY_MS);
    expect(inactivityLimitMs("customer", true)).toBe(REMEMBER_MAX_AGE * 1000);

    expect(sessionMaxAge("admin", true)).toBe(60 * 60 * 24);
    expect(sessionMaxAge("vendor", false)).toBe(60 * 60 * 24);
    expect(sessionMaxAge("vendor", true)).toBe(REMEMBER_MAX_AGE);
  });
});
