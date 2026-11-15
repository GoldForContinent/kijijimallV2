import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/csrf", () => ({
  rejectCrossSite: vi.fn(() => null),
}));

const dbState = vi.hoisted(() => ({
  selectResults: [] as unknown[],
  insertValues: [] as unknown[],
  updateSets: [] as unknown[],
  deleteCalls: 0,
}));

vi.mock("@/db", () => {
  function makeSelectChain() {
    const chain: any = {};
    chain.from = vi.fn(() => chain);
    chain.where = vi.fn(() => chain);
    chain.innerJoin = vi.fn(() => chain);
    chain.leftJoin = vi.fn(() => chain);
    chain.orderBy = vi.fn(() => chain);
    chain.groupBy = vi.fn(() => chain);
    chain.limit = vi.fn(async () => dbState.selectResults.shift() ?? []);
    chain.offset = vi.fn(() => chain);
    chain.$dynamic = vi.fn(() => chain);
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
    chain.returning = vi.fn(async () => [{ id: 1 }]);
    chain.onConflictDoNothing = vi.fn(() => chain);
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
  function makeDeleteChain() {
    const chain: any = {};
    chain.where = vi.fn(async () => {
      dbState.deleteCalls++;
      return undefined;
    });
    return chain;
  }
  return {
    db: {
      select: vi.fn(() => makeSelectChain()),
      insert: vi.fn(() => makeInsertChain()),
      update: vi.fn(() => makeUpdateChain()),
      delete: vi.fn(() => makeDeleteChain()),
    },
  };
});

const sessionState = vi.hoisted(() => ({
  user: null as any,
  sessionData: null as any,
}));

vi.mock("@/lib/session", () => ({
  getSessionUser: vi.fn(async () => sessionState.user),
  getSessionWithData: vi.fn(async () => sessionState.sessionData),
  encodeSession: vi.fn(() => "signed-cookie"),
  sessionCookie: vi.fn((value: string, maxAge?: number) => ({
    name: "km_user",
    value,
    options: { path: "/", httpOnly: true, sameSite: "lax" as const, secure: false, maxAge },
  })),
  inactivityLimitMs: vi.fn((role: string, remember: boolean) => {
    if (role === "admin") return 10 * 60 * 1000;
    return remember ? 7 * 24 * 60 * 60 * 1000 : 30 * 60 * 1000;
  }),
  sessionMaxAge: vi.fn((role: string, remember: boolean) => {
    if (role === "admin") return 10 * 60 * 1000;
    return remember ? 7 * 24 * 60 * 60 * 1000 : undefined;
  }),
}));

vi.mock("@/lib/adminView", () => ({
  getAdminViewMode: vi.fn(async () => "admin"),
}));

import { GET as adminGET, POST as adminPOST } from "@/app/api/admin/route";
import { GET as vendorGET, POST as vendorPOST } from "@/app/api/vendor/route";
import { GET as riderGET, POST as riderPOST } from "@/app/api/rider/route";
import { GET as sessionGET } from "@/app/api/session/route";
import { getAdminViewMode } from "@/lib/adminView";

function req(url = "https://kijijimall.example/api/test", init: RequestInit = {}) {
  return new Request(url, { method: init.method ?? "GET", headers: init.headers, body: init.body });
}

describe("T1.2 authz: admin routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionState.user = null;
    dbState.selectResults = [];
  });

  it("GET /api/admin rejects unauthenticated and non-admin users", async () => {
    let res = await adminGET(req("https://kijijimall.example/api/admin"));
    expect(res.status).toBe(403);
    await expect(res.json()).resolves.toMatchObject({ ok: false, error: "Admins only" });

    sessionState.user = { id: 2, role: "customer", sessionVersion: 0 };
    res = await adminGET(req("https://kijijimall.example/api/admin"));
    expect(res.status).toBe(403);
  });

  it("POST /api/admin rejects non-admin users", async () => {
    sessionState.user = { id: 3, role: "vendor", sessionVersion: 0 };
    const res = await adminPOST(
      new Request("https://kijijimall.example/api/admin", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "https://kijijimall.example" },
        body: JSON.stringify({ action: "nope" }),
      })
    );
    expect(res.status).toBe(403);
    await expect(res.json()).resolves.toMatchObject({ ok: false, error: "Admins only" });
  });
});

describe("T1.2 authz: vendor route guards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionState.user = null;
    dbState.selectResults = [];
  });

  it("GET /api/vendor rejects when not signed in", async () => {
    const res = await vendorGET();
    expect(res.status).toBe(403);
    await expect(res.json()).resolves.toMatchObject({ ok: false, error: "Not signed in" });
  });

  it("GET /api/vendor rejects customer accounts", async () => {
    sessionState.user = { id: 10, role: "customer", storeId: null, sessionVersion: 0 };
    const res = await vendorGET();
    expect(res.status).toBe(403);
    await expect(res.json()).resolves.toMatchObject({ ok: false, error: "Not a vendor account" });
  });

  it("GET /api/vendor rejects vendor-like account with no linked/owned store", async () => {
    sessionState.user = { id: 11, role: "vendor", storeId: null, sessionVersion: 0 };
    // myStore: lookup by storeId skipped; lookup by ownerId -> none
    dbState.selectResults = [[], []];
    const res = await vendorGET();
    expect(res.status).toBe(403);
    await expect(res.json()).resolves.toMatchObject({ ok: false, error: "No store linked to this account" });
  });

  it("POST /api/vendor rejects unauthorized users before action handling", async () => {
    sessionState.user = null;
    const res = await vendorPOST(
      new Request("https://kijijimall.example/api/vendor", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "https://kijijimall.example", "x-forwarded-for": "1.2.3.4" },
        body: JSON.stringify({ action: "addProduct" }),
      })
    );
    expect(res.status).toBe(403);
  });
});

describe("T1.2 authz: rider route guards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionState.user = null;
    dbState.selectResults = [];
  });

  it("GET /api/rider rejects unauthenticated user", async () => {
    const res = await riderGET();
    expect(res.status).toBe(403);
    await expect(res.json()).resolves.toMatchObject({ ok: false, error: "Not signed in" });
  });

  it("GET /api/rider rejects non-rider roles", async () => {
    sessionState.user = { id: 20, role: "customer", phone: null, sessionVersion: 0 };
    const res = await riderGET();
    expect(res.status).toBe(403);
    await expect(res.json()).resolves.toMatchObject({ ok: false, error: "Riders only" });
  });

  it("GET /api/rider requires admin to switch to rider view (explicit access)", async () => {
    sessionState.user = { id: 1, role: "admin", sessionVersion: 0 };
    vi.mocked(getAdminViewMode).mockResolvedValueOnce("admin");
    const res = await riderGET();
    expect(res.status).toBe(403);
    await expect(res.json()).resolves.toMatchObject({ ok: false, error: "Switch to rider view to access rider tools." });
  });

  it("POST /api/rider rejects unauthorized admin not in rider view", async () => {
    sessionState.user = { id: 1, role: "admin", sessionVersion: 0 };
    vi.mocked(getAdminViewMode).mockResolvedValueOnce("admin");
    const res = await riderPOST(
      new Request("https://kijijimall.example/api/rider", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "https://kijijimall.example", "x-forwarded-for": "1.2.3.4" },
        body: JSON.stringify({ action: "updateStatus" }),
      })
    );
    expect(res.status).toBe(403);
  });
});

describe("T1.2 session route behavior", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionState.user = null;
    sessionState.sessionData = null;
    dbState.selectResults = [];
    dbState.insertValues = [];
  });

  it("returns 401 and clears cookie when no active session", async () => {
    dbState.selectResults = [[{ n: 0 }]]; // touch throttle count
    const res = await sessionGET(new Request("https://kijijimall.example/api/session", { headers: { "x-forwarded-for": "1.2.3.4" } }));
    expect(res.status).toBe(401);
    await expect(res.json()).resolves.toMatchObject({ ok: false, error: "Signed out" });
    expect(res.cookies.get("km_user")?.value).toBe("");
  });

  it("returns 429 when session touch is throttled", async () => {
    dbState.selectResults = [[{ n: 999 }]];
    const res = await sessionGET(new Request("https://kijijimall.example/api/session", { headers: { "x-forwarded-for": "1.2.3.4" } }));
    expect(res.status).toBe(429);
  });

  it("slides inactivity window for active remembered non-admin session", async () => {
    dbState.selectResults = [[{ n: 0 }]]; // touch throttle count
    sessionState.sessionData = {
      user: { id: 7, role: "customer", sessionVersion: 2 },
      session: { id: 7, remember: true, v: 2, at: Date.now() - 1000 },
    };
    const res = await sessionGET(new Request("https://kijijimall.example/api/session", { headers: { "x-forwarded-for": "1.2.3.4" } }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ ok: true, data: { userId: 7, role: "customer", remember: true } });
    expect(body.data.inactivityMs).toBe(7 * 24 * 60 * 60 * 1000);
    expect(res.cookies.get("km_user")?.value).toBe("signed-cookie");
    // best-effort touch event recorded
    expect(dbState.insertValues.length).toBeGreaterThanOrEqual(1);
  });

  it("reports admin inactivity policy (10 min, non-remembered semantics)", async () => {
    dbState.selectResults = [[{ n: 0 }]];
    sessionState.sessionData = {
      user: { id: 1, role: "admin", sessionVersion: 0 },
      session: { id: 1, remember: false, v: 0, at: Date.now() - 1000 },
    };
    const res = await sessionGET(new Request("https://kijijimall.example/api/session", { headers: { "x-forwarded-for": "1.2.3.4" } }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.role).toBe("admin");
    expect(body.data.inactivityMs).toBe(10 * 60 * 1000);
  });
});
