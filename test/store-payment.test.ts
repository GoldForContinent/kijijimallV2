import { describe, expect, it } from "vitest";
import { storePaymentDetails } from "@/lib/storePayment";

const store = {
  name: "Baraka Shop",
  phone: "254711200301",
  mpesaTill: "5123456",
  paymentProvider: "till",
  paybillNumber: null,
  paymentAccountNumber: null,
  paymentBankName: null,
  paymentAccountName: null,
  paymentInstructions: null,
};

describe("vendor-direct payment details", () => {
  it("shows a till with the vendor account name", () => {
    const details = storePaymentDetails(store);
    expect(details.ready).toBe(true);
    expect(details.label).toBe("M-Pesa till number");
    expect(details.payTo).toContain("5123456");
    expect(details.payTo).toContain("Baraka Shop");
  });

  it("shows a paybill and the customer account number", () => {
    const details = storePaymentDetails({
      ...store,
      paymentProvider: "paybill",
      paybillNumber: "247247",
      paymentAccountNumber: "ORDER-19",
    });
    expect(details.ready).toBe(true);
    expect(details.payTo).toContain("Paybill 247247");
    expect(details.payTo).toContain("ORDER-19");
  });

  it("is not ready when a bank account is incomplete", () => {
    const details = storePaymentDetails({ ...store, paymentProvider: "bank", paymentAccountNumber: "123456" });
    expect(details.ready).toBe(false);
  });

  it("falls back to the store phone when no till is set", () => {
    const details = storePaymentDetails({ ...store, mpesaTill: null });
    expect(details.accountNumber).toBe("254711200301");
    expect(details.ready).toBe(true);
  });
});
