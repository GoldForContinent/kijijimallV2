import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/csrf", () => ({
  rejectCrossSite: vi.fn(() => null),
}));

const dbState = vi.hoisted(() => ({
  selectResults: [] as unknown[],
  insertValues: [] as unknown[],
  updateSets: [] as unknown[],
}));

vi.mock("@/db", () => {
  function makeSelectChain() {
    const chain: any = {};
    chain.from = vi.fn(() => chain);
    chain.where = vi.fn(() => chain);
    chain.innerJoin = vi.fn(() => chain);
    chain.orderBy = vi.fn(() => chain);
    chain.limit = vi.fn(async () => dbState.selectResults.shift() ?? []);
    // allow awaiting directly for queries that don't call limit in our mocks
    chain.then = (onFulfilled: any, onRejected: any) =>
      Promise.resolve(dbState.selectResults.shift() ?? []).then(onFulfilled, onRejected);
    return chain;
  }
  function makeInsertChain() {
    const chain: any = {};
    chain.values = vi.fn((v: unknown) => {
      dbState.insertValues.push(v);
      return chain;
    });
    chain.returning = vi.fn(async () => []);
    chain.then = (onFulfilled: any, onRejected: any) =>
      Promise.resolve([]).then(onFulfilled, onRejected);
    return chain;
  }
  function makeUpdateChain() {
    const chain: any = {};
    chain.set = vi.fn((v: unknown) => {
      dbState.updateSets.push(v);
      return chain;
    });
    chain.where = vi.fn(async () => undefined);
    return chain;
  }
  return {
    db: {
      select: vi.fn(() => makeSelectChain()),
      insert: vi.fn(() => makeInsertChain()),
      update: vi.fn(() => makeUpdateChain()),
    },
  };
});

const sessionState = vi.hoisted(() => ({
  user: null as any,
}));

vi.mock("@/lib/session", () => ({
  getSessionUser: vi.fn(async () => sessionState.user),
}));

import { feePerUnit, feeTermsFor, splitLine } from "@/lib/pricing";
import { sha256Hex } from "@/lib/hash";
import { canSeeOrder } from "@/lib/orderAccess";
import { POST as paymentClaimPOST } from "@/app/api/orders/payment-claim/route";
import { rejectCrossSite } from "@/lib/csrf";

function jsonReq(body: unknown, headers: Record<string, string> = {}) {
  return new Request("https://kijijimall.example/api/orders/payment-claim", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "https://kijijimall.example",
      "x-forwarded-for": "1.2.3.4",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

describe("T1.1 characterization: checkout pricing/fees", () => {
  it("markup plan applies percent with floor and cap per unit", () => {
    expect(feePerUnit({ plan: "markup", markupPercent: 5, markupFloorKes: 5, markupCapKes: 50 }, 50)).toBe(5); // raw 3 -> floor 5
    expect(feePerUnit({ plan: "markup", markupPercent: 5, markupFloorKes: 5, markupCapKes: 50 }, 200)).toBe(10);
    expect(feePerUnit({ plan: "markup", markupPercent: 5, markupFloorKes: 5, markupCapKes: 50 }, 5000)).toBe(50); // cap
  });

  it("commission/subscription take percent of unit price", () => {
    expect(feePerUnit({ plan: "commission", commissionPercent: 3 }, 1000)).toBe(30);
    expect(feePerUnit({ plan: "subscription", commissionPercent: 4 }, 1000)).toBe(40);
  });

  it("free and lead_fee take no per-unit fee", () => {
    expect(feePerUnit({ plan: "free" }, 1000)).toBe(0);
    expect(feePerUnit({ plan: "lead_fee" }, 1000)).toBe(0);
  });

  it("splitLine freezes platform fee for whole line and vendor base per unit", () => {
    expect(splitLine({ plan: "markup", markupPercent: 5 }, 200, 3)).toEqual({ platformFee: 30, basePrice: 190 });
    expect(splitLine({ plan: "commission", commissionPercent: 3 }, 1000, 2)).toEqual({ platformFee: 60, basePrice: 970 });
  });

  it("feeTermsFor snapshots plan/rate for ledger evidence", () => {
    expect(feeTermsFor({ monetizationPlan: "markup", markupPercent: 7 })).toEqual({ plan: "markup", rate: 7 });
    expect(feeTermsFor({ monetizationPlan: "commission", commissionPercent: 3 })).toEqual({ plan: "commission", rate: 3 });
    expect(feeTermsFor({ monetizationPlan: "subscription", commissionPercent: 4 })).toEqual({ plan: "subscription", rate: 4 });
    expect(feeTermsFor({ monetizationPlan: "lead_fee" })).toEqual({ plan: "lead_fee", rate: 0 });
    expect(feeTermsFor({})).toEqual({ plan: "markup", rate: 5 });
  });

  it("agreement/document hash is stable (evidence trail)", () => {
    const a = sha256Hex("Vendor Fee Agreement v1\nTerms...");
    const b = sha256Hex("Vendor Fee Agreement v1\nTerms...");
    const c = sha256Hex("Vendor Fee Agreement v1\nTerms... ");
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).toMatch(/^[a-f0-9]{64}$/);
  });
});

describe("T1.1 characterization: order access", () => {
  beforeEach(() => {
    sessionState.user = null;
    dbState.selectResults = [];
  });

  const baseOrder: any = {
    id: 42,
    publicToken: "tok-abc",
    customerPhone: "+254712345678",
    riderId: null,
  };

  it("allows holder of per-order public token", async () => {
    await expect(canSeeOrder(baseOrder, "tok-abc")).resolves.toBe(true);
  });

  it("denies anonymous without valid token", async () => {
    await expect(canSeeOrder(baseOrder, "wrong")).resolves.toBe(false);
    await expect(canSeeOrder(baseOrder, null)).resolves.toBe(false);
  });

  it("allows admin session", async () => {
    sessionState.user = { id: 1, role: "admin", phone: "+254700000000" };
    await expect(canSeeOrder(baseOrder, null)).resolves.toBe(true);
  });

  it("allows customer matched by normalized phone", async () => {
    sessionState.user = { id: 2, role: "customer", phone: "0712345678" };
    await expect(canSeeOrder(baseOrder, null)).resolves.toBe(true);
  });

  it("allows assigned rider linked to session user", async () => {
    sessionState.user = { id: 9, role: "rider", phone: "+254799999999" };
    dbState.selectResults = [[{ id: 7, userId: 9 }]]; // rider lookup
    await expect(canSeeOrder({ ...baseOrder, riderId: 7 }, null)).resolves.toBe(true);
  });

  it("denies unrelated signed-in user", async () => {
    sessionState.user = { id: 3, role: "customer", phone: "+254700000001" };
    await expect(canSeeOrder(baseOrder, null)).resolves.toBe(false);
  });
});

describe("T1.1 characterization: payment claim route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionState.user = { id: 5, role: "customer" };
    dbState.selectResults = [];
    dbState.insertValues = [];
    dbState.updateSets = [];
  });

  it("rejects invalid body/order id/code", async () => {
    let res = await paymentClaimPOST(jsonReq({ orderId: "x", code: "ABCD" }));
    expect(res.status).toBe(400);
    res = await paymentClaimPOST(jsonReq({ orderId: 1, code: "ab" }));
    expect(res.status).toBe(400);
  });

  it("returns 404 when order missing or viewer unauthorized", async () => {
    // tooManyPaymentClaims: byOrder count, byIp count; then order lookup
    dbState.selectResults = [[{ n: 0 }], [{ n: 0 }], []]; // counts..., order not found
    const res = await paymentClaimPOST(jsonReq({ orderId: 99, code: "QWE12345" }));
    expect(res.status).toBe(404);
  });

  it("returns alreadyPaid when order is paid", async () => {
    dbState.selectResults = [
      [{ n: 0 }], [{ n: 0 }], // throttle counts (order, ip)
      [{ id: 10, paymentStatus: "paid", publicToken: "t", customerPhone: null, riderId: null, storeId: 1, total: 500 }], // order
    ];
    const res = await paymentClaimPOST(jsonReq({ orderId: 10, code: "QWE12345", t: "t" }));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true, data: { alreadyPaid: true } });
  });

  it("records claim for pending unpaid order", async () => {
    dbState.selectResults = [
      [{ n: 0 }], [{ n: 0 }], // throttle counts (order, ip)
      [{ id: 10, paymentStatus: "pending", publicToken: "t", customerPhone: null, riderId: null, storeId: 1, total: 500 }], // order
      [{ id: 1, mpesaTill: "123456", phone: "0700" }], // store
      [{ id: 55, verification: "unclaimed", payTo: null }], // payment row
    ];
    const res = await paymentClaimPOST(jsonReq({ orderId: 10, code: "QWE12345", t: "t" }));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true, data: { claimed: true } });
    expect(rejectCrossSite).toHaveBeenCalled();
    expect(dbState.updateSets.length).toBeGreaterThanOrEqual(1);
    expect(dbState.updateSets[0]).toMatchObject({ providerRef: "QWE12345", verification: "claimed" });
  });
});
