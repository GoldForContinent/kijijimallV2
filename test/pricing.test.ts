import { describe, expect, it } from "vitest";
import { feePerUnit, splitLine } from "@/lib/pricing";

/* The fee rules decide what the customer is charged and what the vendor
   keeps. They are money rules, so they get their own tests. */

describe("feePerUnit", () => {
  it("takes a percentage on the markup plan", () => {
    expect(feePerUnit({ plan: "markup", markupPercent: 5 }, 1000)).toBe(50);
  });

  it("never takes less than the floor", () => {
    expect(feePerUnit({ plan: "markup", markupPercent: 5, markupFloorKes: 5 }, 10)).toBe(5);
    expect(feePerUnit({ plan: "markup", markupPercent: 1, markupFloorKes: 5 }, 100)).toBe(5);
  });

  it("never takes more than the cap", () => {
    expect(feePerUnit({ plan: "markup", markupPercent: 30, markupCapKes: 50 }, 10000)).toBe(50);
  });

  it("takes the commission percentage on commission and subscription plans", () => {
    expect(feePerUnit({ plan: "commission", commissionPercent: 3 }, 1000)).toBe(30);
    expect(feePerUnit({ plan: "subscription", commissionPercent: 3 }, 1000)).toBe(30);
  });

  it("takes nothing on free and lead-fee plans", () => {
    expect(feePerUnit({ plan: "free" }, 1000)).toBe(0);
    expect(feePerUnit({ plan: "lead_fee" }, 1000)).toBe(0);
  });

  it("defaults to a 5% markup when a store has no plan set", () => {
    expect(feePerUnit({}, 1000)).toBe(50);
    expect(feePerUnit({ plan: null }, 1000)).toBe(50);
  });

  it("rounds to whole shillings", () => {
    expect(feePerUnit({ plan: "commission", commissionPercent: 3 }, 333)).toBe(10);
    expect(Number.isInteger(feePerUnit({ plan: "markup", markupPercent: 7.5 }, 999))).toBe(true);
  });
});

describe("splitLine", () => {
  it("splits a line into the platform fee and the vendor's base price", () => {
    const { platformFee, basePrice } = splitLine({ plan: "markup", markupPercent: 5 }, 1000, 3);
    expect(platformFee).toBe(150); // 50 per unit × 3
    expect(basePrice).toBe(950); // per unit
  });

  it("keeps the vendor's share of the whole line equal to price minus fee", () => {
    const { platformFee, basePrice } = splitLine({ plan: "commission", commissionPercent: 3 }, 1000, 4);
    expect(platformFee).toBe(120);
    expect(basePrice * 4 + platformFee).toBe(4000);
  });

  it("gives the vendor everything on a free plan", () => {
    const { platformFee, basePrice } = splitLine({ plan: "free" }, 750, 2);
    expect(platformFee).toBe(0);
    expect(basePrice).toBe(750);
  });
});
