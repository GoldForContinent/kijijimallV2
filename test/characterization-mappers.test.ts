import { describe, expect, it } from "vitest";
import { toOrderHistoryItems } from "@/lib/orders/mappers";
import { clientIp } from "@/lib/clientIp";
import { mapVendorStore, mapVendorOrders, mapVendorAgreement } from "@/lib/vendor/mappers";

describe("C1.1 characterization: orders history mapper", () => {
  it("maps DB rows to API order history view model (ISO dates, selected fields)", () => {
    const rows = [{
      id: 10,
      orderNo: "KM-10",
      total: 1200,
      status: "delivered",
      createdAt: new Date("2026-05-01T10:20:30.000Z"),
      storeName: "Shop A",
    }];
    expect(toOrderHistoryItems(rows as any)).toEqual([{
      id: 10,
      orderNo: "KM-10",
      total: 1200,
      status: "delivered",
      storeName: "Shop A",
      createdAt: "2026-05-01T10:20:30.000Z",
    }]);
  });
});

describe("C1.1 characterization: clientIp helper", () => {
  it("prefers first x-forwarded-for entry and trims it", () => {
    const req = new Request("https://x.test", { headers: { "x-forwarded-for": " 1.2.3.4, 5.6.7.8 " } });
    expect(clientIp(req)).toBe("1.2.3.4");
  });
  it("falls back to x-real-ip, else null", () => {
    expect(clientIp(new Request("https://x.test", { headers: { "x-real-ip": "9.9.9.9" } }))).toBe("9.9.9.9");
    expect(clientIp(new Request("https://x.test"))).toBeNull();
  });
});

describe("C1.1 characterization: vendor dashboard mappers", () => {
  it("maps store with monetization defaults and normalized nullable fields", () => {
    const store: any = {
      id: 1, name: "S", slug: "s", businessTypeId: 2, zoneId: 3, tagline: null, phone: null, cover: null,
      rating: 4.5, reviewCount: 2, deliveryFee: 50, minOrder: 100, prepMinutes: 20, isOpen: true,
      mpesaTill: null, legalName: null, registrationNumber: null, feePhone: null, isVerified: false,
      monetizationPlan: null, markupPercent: null, markupFloorKes: null, markupCapKes: null,
      commissionPercent: null, subscriptionKes: null, subscriptionItemLimit: null, bookingFeeKes: null,
      planActiveFrom: null, planActiveUntil: null, planNotes: null,
    };
    const out = mapVendorStore(store, { zoneName: "Rafiki", flowType: "shop", businessTypeName: "Duka" });
    expect(out).toMatchObject({
      id: 1, zoneName: "Rafiki", flowType: "shop", businessTypeName: "Duka",
      tagline: "", phone: "", cover: "", mpesaTill: "", legalName: "", registrationNumber: "", feePhone: "",
      monetization: { plan: "markup", markupPercent: 5, markupFloorKes: 5, markupCapKes: 50, commissionPercent: 3, subscriptionKes: 1500, subscriptionItemLimit: 200, bookingFeeKes: 80, planActiveFrom: null, planActiveUntil: null, planNotes: "" },
    });
  });

  it("maps orders/items with ISO createdAt and defaults", () => {
    const orders: any[] = [{
      id: 9, orderNo: "KM-9", status: "placed", flowType: "shop", customerName: "A", customerPhone: "07",
      address: null, notes: null, items: [{ name: "X", price: 100, qty: 2, options: "hot" }],
      total: 200, paymentMethod: "mpesa", paymentStatus: "pending", deliveryOtp: "123456", riderId: null,
      createdAt: new Date("2026-02-03T04:05:06Z"), statusLog: [],
    }];
    expect(mapVendorOrders(orders as any)).toEqual([{
      id: 9, orderNo: "KM-9", status: "placed", flowType: "shop", customerName: "A", customerPhone: "07",
      address: "", notes: "", items: [{ name: "X", price: 100, qty: 2, options: "hot" }],
      total: 200, paymentMethod: "mpesa", paymentStatus: "pending", paymentReference: "", deliveryOtp: "123456", riderId: null,
      createdAt: "2026-02-03T04:05:06.000Z", statusLog: [],
    }]);
  });

  it("maps agreement status dates and nullable fields", () => {
    expect(mapVendorAgreement({ required: true, accepted: false, acceptedAt: null, acceptedVersion: null, version: null }))
      .toEqual({ required: true, accepted: false, acceptedAt: null, acceptedVersion: null, title: null });
    expect(mapVendorAgreement({ required: true, accepted: true, acceptedAt: new Date("2026-01-01T00:00:00Z"), acceptedVersion: "v1", version: { title: "Fee Agreement" } }))
      .toEqual({ required: true, accepted: true, acceptedAt: "2026-01-01T00:00:00.000Z", acceptedVersion: "v1", title: "Fee Agreement" });
  });
});
