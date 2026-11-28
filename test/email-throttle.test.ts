import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  EMAIL_DAY_MS,
  EMAIL_WINDOW_MS,
  MAX_EMAILS_PER_DAY,
  MAX_EMAILS_PER_HOUR,
  MAX_RESENDS_PER_IP,
  emailDayIdentifier,
  emailWindowIdentifier,
} from "@/lib/auth-core/email-throttle-keys";

function read(rel: string): string {
  const p = path.join(process.cwd(), rel);
  expect(existsSync(p), `missing file: ${rel}`).toBe(true);
  return readFileSync(p, "utf8");
}

describe("verification email throttles", () => {
  it("uses shared epoch-aligned buckets", () => {
    const now = Date.UTC(2026, 10, 28, 17, 30);
    expect(emailWindowIdentifier(now)).toBe(
      `email:send:hour:${Math.floor(now / EMAIL_WINDOW_MS)}`
    );
    expect(emailDayIdentifier(now)).toBe(
      `email:send:day:${Math.floor(now / EMAIL_DAY_MS)}`
    );
  });

  it("stays below the Resend free-plan ceiling", () => {
    expect(MAX_EMAILS_PER_HOUR).toBeLessThanOrEqual(60);
    expect(MAX_EMAILS_PER_DAY).toBeLessThanOrEqual(100);
    expect(MAX_RESENDS_PER_IP).toBe(5);
  });

  it("caps signup, resend, IP abuse and the shared email budget", () => {
    const signup = read("src/app/api/signup/route.ts");
    expect(signup).toContain("rejectCrossSite(req)");
    expect(signup).toContain("tooManySignupAttempts(identifier, ip)");
    expect(signup).toContain("tooManyEmails()");
    expect(signup).toContain("recordEmailSent()");

    const resend = read("src/app/api/resend-verification/route.ts");
    expect(resend).toContain("rejectCrossSite(req)");
    expect(resend).toContain("MAX_RESENDS_PER_EMAIL");
    expect(resend).toContain("MAX_RESENDS_PER_IP");
    expect(resend).toContain("tooManyEmails()");
    expect(resend).toContain("recordEmailSent()");
  });
});
