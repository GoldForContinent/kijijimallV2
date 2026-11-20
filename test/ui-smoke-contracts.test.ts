import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function read(rel: string): string {
  const p = path.join(process.cwd(), rel);
  expect(existsSync(p), `missing file: ${rel}`).toBe(true);
  return readFileSync(p, "utf8");
}

describe("T1.3 UI smoke/contract checks (high-risk flows)", () => {
  describe("Admin console actions", () => {
    it("AdminClient exposes core admin console contract and high-risk actions", () => {
      const src = read("src/components/admin/AdminClient.tsx");
      expect(src).toContain("export function AdminClient");
      // key tabs/surfaces present in the monolith
      expect(src).toContain("Users & Roles");
      expect(src).toContain("Vendor fees");
      expect(src).toMatch(/Orders|Users|Fees|Agreements/);
      // data/command layer contract (extracted to shared hook)
      expect(src).toMatch(/useAdminData/);
      expect(src).toMatch(/\bact\b/);

      const hook = read("src/components/admin/useAdminData.ts");
      expect(hook).toContain('fetch("/api/admin"');
      expect(hook).toMatch(/const\s+act\s*=|action/i);
    });

    it("admin sub-tabs remain wired for high-risk user/fee actions", () => {
      const usersTab = read("src/components/admin/UsersTab.tsx");
      expect(usersTab).toMatch(/export function UsersTab/);
      expect(usersTab).toMatch(/role|status/i);
      expect(usersTab).toMatch(/suspend|ban|delete/i);

      const feesTab = read("src/components/admin/VendorFeesTab.tsx");
      expect(feesTab).toMatch(/export function VendorFeesTab/);
      expect(feesTab).toMatch(/agreement/i);
      expect(feesTab).toMatch(/record|waive|fee|payment/i);
    });
  });

  describe("Vendor dashboard actions", () => {
    it("ShopDashboard and vendor shell expose order/payment/catalog actions", () => {
      const shop = read("src/components/vendor/ShopDashboard.tsx");
      expect(shop).toContain("export function ShopDashboard");
      expect(shop).toContain("StoreSettings");
      expect(shop).toContain("VendorShell");
      // vendor actions rely on shared action contract / API
      expect(shop).toMatch(/act\(|onAction|useVendorData/);

      const shared = read("src/components/vendor/shared.tsx");
      expect(shared).toContain("/api/vendor");
      expect(shared).toMatch(/export type Act|export .*Act|useVendorData/);
      // key vendor actions referenced across shared/dashboard flows
      expect(shared).toMatch(/confirmPayment|rejectPayment|acceptOrder|markReady|outForDelivery|dispense|cancel/);

      for (const f of [
        "src/components/vendor/VendorClient.tsx",
        "src/components/vendor/MenuDashboard.tsx",
        "src/components/vendor/PharmacyDashboard.tsx",
        "src/components/vendor/ReorderDashboard.tsx",
      ]) {
        expect(read(f).length).toBeGreaterThan(100);
      }
    });
  });

  describe("Checkout and tracking flows", () => {
    it("checkout posts orders via /api/orders", () => {
      const src = read("src/components/checkout/CheckoutClient.tsx");
      expect(src).toContain("export function CheckoutClient");
      expect(src).toContain('fetch("/api/orders"');
      expect(src).toMatch(/paymentMethod|mpesa|pay/i);
      expect(src).toContain("/order/");
    });

    it("checkout is account-only and returns shoppers after login or signup", () => {
      const page = read("src/app/checkout/page.tsx");
      expect(page).toContain("redirect(`/login?next=");
      expect(page).toContain("if (!user)");

      const route = read("src/app/api/orders/route.ts");
      expect(route).toContain("Sign in to place an order.");
      expect(route).toContain("customerUserId: customerUser.id");

      const login = read("src/components/community/LoginClient.tsx");
      expect(login).toContain("/signup?next=");
      const signup = read("src/components/community/SignupClient.tsx");
      expect(signup).toContain("getNext() ?? json.data.redirect");
    });

    it("order tracker fetches tracking data and integrates payment claim", () => {
      const tracker = read("src/components/OrderTracker.tsx");
      expect(tracker).toContain("export function OrderTracker");
      expect(tracker).toContain("/api/order/");
      expect(tracker).toContain("/track");
      expect(tracker).toContain("PaymentClaim");

      const claim = read("src/components/PaymentClaim.tsx");
      expect(claim).toContain("export function PaymentClaim");
      expect(claim).toContain("/api/orders/payment-claim");
      expect(claim).toMatch(/I have paid|claim/i);
    });
  });
});
