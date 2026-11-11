import { describe, expect, it } from "vitest";
import { hashPassword, isPasswordStrong, normalisePhone, verifyPassword } from "@/lib/auth";

describe("normalisePhone", () => {
  it("keeps the local 07… form", () => {
    expect(normalisePhone("0722123456")).toBe("0722123456");
  });

  it("converts the international forms to the same number", () => {
    expect(normalisePhone("+254722123456")).toBe("0722123456");
    expect(normalisePhone("254722123456")).toBe("0722123456");
    expect(normalisePhone("722123456")).toBe("0722123456");
  });

  it("ignores spaces and dashes", () => {
    expect(normalisePhone("0722 123 456")).toBe("0722123456");
    expect(normalisePhone("0722-123-456")).toBe("0722123456");
  });

  it("does not invent digits", () => {
    expect(normalisePhone("")).toBe("");
  });
});

describe("password hashing", () => {
  it("verifies the right password", () => {
    const stored = hashPassword("correct horse battery");
    expect(verifyPassword("correct horse battery", stored)).toBe(true);
  });

  it("rejects the wrong password", () => {
    const stored = hashPassword("correct horse battery");
    expect(verifyPassword("Correct horse battery", stored)).toBe(false);
    expect(verifyPassword("", stored)).toBe(false);
  });

  it("rejects an account with no password set", () => {
    expect(verifyPassword("anything", null)).toBe(false);
  });

  it("salts every hash", () => {
    expect(hashPassword("same password")).not.toBe(hashPassword("same password"));
  });
});

describe("isPasswordStrong", () => {
  it("needs at least 8 characters", () => {
    expect(isPasswordStrong("1234567")).toBe(false);
    expect(isPasswordStrong("12345678")).toBe(true);
  });
});
