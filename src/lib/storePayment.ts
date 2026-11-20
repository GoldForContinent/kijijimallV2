/* Vendor-direct payment details.

   Customers pay the store, not PataKaribu. This helper is the single place
   that turns a store's saved payment setup into the wording shown at checkout,
   on the tracking page, and in the vendor dashboard. */

export type PaymentProvider = "till" | "paybill" | "bank";

export type StorePaymentRow = {
  name: string;
  phone: string | null;
  mpesaTill: string | null;
  paymentProvider: string | null;
  paybillNumber: string | null;
  paymentAccountNumber: string | null;
  paymentBankName: string | null;
  paymentAccountName: string | null;
  paymentInstructions: string | null;
};

export type StorePaymentDetails = {
  provider: PaymentProvider;
  method: "mpesa" | "bank";
  ready: boolean;
  label: string;
  accountNumber: string;
  secondaryNumber: string;
  accountName: string;
  bankName: string;
  payTo: string;
  instructions: string;
};

const clean = (value: string | null | undefined) => value?.trim() ?? "";

export function storePaymentDetails(store: StorePaymentRow): StorePaymentDetails {
  const requested = clean(store.paymentProvider) as PaymentProvider;
  const provider: PaymentProvider = ["till", "paybill", "bank"].includes(requested)
    ? requested
    : "till";
  const accountName = clean(store.paymentAccountName) || clean(store.name);
  const bankName = clean(store.paymentBankName);
  const instructions = clean(store.paymentInstructions);
  const accountNumber = clean(store.paymentAccountNumber);

  if (provider === "paybill") {
    const paybill = clean(store.paybillNumber);
    const secondary = accountNumber || clean(store.phone);
    return {
      provider,
      method: "mpesa",
      ready: Boolean(paybill && secondary),
      label: "M-Pesa paybill number",
      accountNumber: paybill,
      secondaryNumber: secondary,
      accountName,
      bankName: "",
      payTo: `Paybill ${paybill}, account ${secondary} · ${accountName}`,
      instructions,
    };
  }

  if (provider === "bank") {
    return {
      provider,
      method: "bank",
      ready: Boolean(accountNumber && bankName),
      label: "Bank account number",
      accountNumber,
      secondaryNumber: "",
      accountName,
      bankName,
      payTo: `${bankName} ${accountNumber} · ${accountName}`,
      instructions,
    };
  }

  const till = clean(store.mpesaTill) || clean(store.phone);
  return {
    provider,
    method: "mpesa",
    ready: Boolean(till),
    label: "M-Pesa till number",
    accountNumber: till,
    secondaryNumber: "",
    accountName,
    bankName: "",
    payTo: `Till ${till} · ${accountName}`,
    instructions,
  };
}
