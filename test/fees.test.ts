import { describe, expect, it } from "vitest";
import { feeTermsFor } from "@/lib/pricing";
import { sha256Hex } from "@/lib/hash";

/* The fee ledger is the evidence if a vendor ever does not pay, so two things
   matter: the plan and rate that produced a figure are frozen with it, and
   the text a vendor signed cannot be edited without showing. */

describe("feeTermsFor", () => {
  it("snapshots the markup plan and rate", () => {
    expect(feeTermsFor({ monetizationPlan: "markup", markupPercent: 7 })).toEqual({
      plan: "markup",
      rate: 7,
    });
  });

  it("snapshots the commission plan and rate", () => {
    expect(feeTermsFor({ monetizationPlan: "commission", commissionPercent: 3 })).toEqual({
      plan: "commission",
      rate: 3,
    });
  });

  it("treats subscription like commission", () => {
    expect(feeTermsFor({ monetizationPlan: "subscription", commissionPercent: 4 }).rate).toBe(4);
  });

  it("falls back to the defaults when a store has no plan set", () => {
    expect(feeTermsFor({})).toEqual({ plan: "markup", rate: 5 });
    expect(feeTermsFor({ monetizationPlan: null })).toEqual({ plan: "markup", rate: 5 });
  });

  it("records a zero rate for free and lead-fee plans", () => {
    expect(feeTermsFor({ monetizationPlan: "free" })).toEqual({ plan: "free", rate: 0 });
    expect(feeTermsFor({ monetizationPlan: "lead_fee" })).toEqual({ plan: "lead_fee", rate: 0 });
  });
});

describe("sha256Hex", () => {
  it("is stable for the same text", () => {
    expect(sha256Hex("the agreement")).toBe(sha256Hex("the agreement"));
  });

  it("changes when a single character changes", () => {
    expect(sha256Hex("the agreement")).not.toBe(sha256Hex("the agreement."));
  });

  it("is a 64-character hex digest", () => {
    expect(sha256Hex("x")).toMatch(/^[0-9a-f]{64}$/);
  });

  it("separates two versions of a document", () => {
    const v1 = sha256Hex("version one text");
    const v2 = sha256Hex("version two text");
    expect(v1).not.toBe(v2);
  });
});
