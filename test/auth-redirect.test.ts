import { afterEach, describe, expect, it } from "vitest";
import { appOrigin } from "@/lib/auth-core/origin";
import { safeNextPath } from "@/lib/auth-core/redirect";

const previousSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

afterEach(() => {
  if (previousSiteUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
  else process.env.NEXT_PUBLIC_SITE_URL = previousSiteUrl;
});

describe("safeNextPath", () => {
  it("keeps app-local destinations", () => {
    expect(safeNextPath("/checkout")).toBe("/checkout");
    expect(safeNextPath("/account?tab=orders")).toBe("/account?tab=orders");
  });

  it("rejects external and protocol-relative destinations", () => {
    expect(safeNextPath("https://example.com")).toBe("/account");
    expect(safeNextPath("//example.com")).toBe("/account");
    expect(safeNextPath("/\\example.com")).toBe("/account");
    expect(safeNextPath(null)).toBe("/account");
    expect(safeNextPath("/checkout", "/")).toBe("/checkout");
    expect(safeNextPath(undefined, "/")).toBe("/");
  });
});

describe("appOrigin", () => {
  it("uses the request host by default", () => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    expect(appOrigin(new Request("https://preview.example/checkout"))).toBe("https://preview.example");
  });

  it("prefers the configured canonical site URL", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://patakaribu.co.ke/";
    expect(appOrigin(new Request("https://preview.example/checkout"))).toBe("https://patakaribu.co.ke");
  });
});
