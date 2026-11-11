import { describe, expect, it } from "vitest";
import { MIN_AGE, ageFromDob, isAdultDob, isValidEmail, maxDobForAdult, normaliseEmail } from "@/lib/identity";

describe("normaliseEmail", () => {
  it("lower-cases and trims", () => {
    expect(normaliseEmail("  Hello@Example.COM ")).toBe("hello@example.com");
  });
});

describe("isValidEmail", () => {
  it("accepts ordinary addresses", () => {
    expect(isValidEmail("customer@example.co.ke")).toBe(true);
  });

  it("rejects malformed addresses", () => {
    expect(isValidEmail("customer@")).toBe(false);
    expect(isValidEmail("customer@example")).toBe(false);
    expect(isValidEmail("no-at-sign.com")).toBe(false);
    expect(isValidEmail("two@@example.com")).toBe(false);
  });
});

describe("ageFromDob", () => {
  const today = new Date(2026, 5, 15); // 15 June 2026

  it("counts whole years", () => {
    expect(ageFromDob("1990-06-15", today)).toBe(36);
    expect(ageFromDob("1990-06-16", today)).toBe(35);
  });

  it("rejects impossible dates", () => {
    expect(ageFromDob("1990-02-31", today)).toBeNull();
    expect(ageFromDob("15/06/1990", today)).toBeNull();
    expect(ageFromDob("", today)).toBeNull();
  });
});

describe("isAdultDob", () => {
  it("enforces the minimum age", () => {
    expect(isAdultDob("1990-01-01")).toBe(true);
    expect(isAdultDob("2015-01-01")).toBe(false);
    expect(MIN_AGE).toBe(18);
  });
});

describe("maxDobForAdult", () => {
  it("is the day the person turns the minimum age", () => {
    expect(maxDobForAdult(new Date(2026, 5, 15))).toBe("2008-06-15");
  });

  it("does not slip a day east of UTC (Kenya is UTC+3)", () => {
    expect(maxDobForAdult(new Date(2026, 0, 1))).toBe("2008-01-01");
    expect(maxDobForAdult(new Date(2026, 11, 31))).toBe("2008-12-31");
  });
});
