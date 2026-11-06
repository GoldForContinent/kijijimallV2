/* Renders each vendor dashboard with mock data to catch runtime errors
   that a type-check cannot see (undefined access, bad hook usage, etc).
   Run with:  npx tsx scripts/render-dashboards.tsx                       */

import { renderToStaticMarkup } from "react-dom/server";
import { createElement, type ReactElement } from "react";

import { ShopDashboard } from "@/components/vendor/ShopDashboard";
import { MenuDashboard } from "@/components/vendor/MenuDashboard";
import { ReorderDashboard } from "@/components/vendor/ReorderDashboard";
import { PharmacyDashboard } from "@/components/vendor/PharmacyDashboard";

const now = new Date().toISOString();
const ago = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();

const base = {
  zone: "Rafiki",
  store: {
    id: 1,
    name: "Baraka Shop",
    tagline: "Everything for the mtaani",
    isOpen: true,
    deliveryFee: 80,
    minOrder: 150,
    prepMinutes: 20,
    flowType: "shop",
    status: "active",
    isVerified: true,
    businessTypeName: "Minimart",
  },
  orders: [
    {
      id: 11,
      orderNo: "KM-1001",
      status: "placed",
      flowType: "shop",
      customerName: "Achieng",
      customerPhone: "0722000111",
      address: "Block 4",
      notes: "",
      items: [{ name: "Supermalt 50cl", price: 80, qty: 2, options: undefined }],
      total: 240,
      paymentMethod: "cod",
      paymentStatus: "pending",
      deliveryOtp: "4821",
      riderId: null,
      createdAt: ago(1),
      statusLog: [],
    },
    {
      id: 12,
      orderNo: "KM-1002",
      status: "accepted",
      flowType: "shop",
      customerName: "Mercy",
      customerPhone: "0722000222",
      address: "Block 9",
      notes: "Call on arrival",
      items: [{ name: "Basmati Rice 1kg", price: 160, qty: 1, options: undefined }],
      total: 320,
      paymentMethod: "cod",
      paymentStatus: "pending",
      deliveryOtp: "9134",
      riderId: 1,
      createdAt: ago(4),
      statusLog: [],
    },
  ],
  categories: [
    { id: 1, name: "Drinks" },
    { id: 2, name: "Groceries" },
  ],
  products: [
    {
      id: 21,
      name: "Supermalt 50cl",
      description: "Ice cold",
      price: 80,
      stock: 24,
      categoryId: 1,
      categoryName: "Drinks",
      image: null,
      options: [],
    },
    {
      id: 22,
      name: "Basmati Rice 1kg",
      description: null,
      price: 160,
      stock: 8,
      categoryId: 2,
      categoryName: "Groceries",
      image: null,
      options: [{ id: "size", label: "Size", required: true, choices: [{ label: "1kg", price: 0 }] }],
    },
  ],
  deals: [
    {
      id: 31,
      productId: 21,
      productName: "Supermalt 50cl",
      price: 70,
      stockLimit: 20,
      sold: 6,
      endsAt: new Date(Date.now() + 6 * 3600_000).toISOString(),
    },
  ],
  riders: [
    { id: 1, name: "Sam Kamau", phone: "254720555666" },
    { id: 2, name: "Ali Hassan", phone: "254720555777" },
  ],
  deliveryWindows: ["Morning (8-10am)", "Midday (12-2pm)"],
  consultations: [
    {
      id: 41,
      ref: "RX-7K2M4P",
      kind: "consult" as const,
      customerName: "Wanjiku Kamau",
      customerPhone: "254711555001",
      symptoms: "Fever and headache for two days.",
      hasImage: false,
      image: null,
      status: "pending" as const,
      note: "",
      items: [],
      createdAt: ago(3),
    },
    {
      id: 42,
      ref: "RX-3D8R6C",
      kind: "prescription" as const,
      customerName: "Brian Otieno",
      customerPhone: "254711555002",
      symptoms: "Script for hypertension.",
      hasImage: true,
      image: "data:image/png;base64,iVBORw0KGgo=",
      status: "approved" as const,
      note: "Dispense as prescribed.",
      items: [{ productId: 21, name: "Supermalt 50cl", price: 80, qty: 1 }],
      createdAt: ago(9),
    },
  ],
  today: { orders: 2, revenue: 560, pending: 1, unitsSold: 3 },
};

type Vendor = Parameters<typeof ShopDashboard>[0]["vendor"];

function makeVendor(flowType: string) {
  const data = { ...base, store: { ...base.store, flowType } };
  return {
    data,
    err: null,
    act: async () => true,
    sound: false,
    setSound: () => {},
    placed: null,
    showAlert: false,
    ack: () => {},
  } as unknown as Vendor;
}

const cases: Array<[string, (v: Vendor) => ReactElement, string, string[]]> = [
  ["ShopDashboard", (v) => createElement(ShopDashboard, { vendor: v }), "shop", ["To pack", "Shelf", "Bulk prices", "Sections", "Deals", "Settings"]],
  ["MenuDashboard", (v) => createElement(MenuDashboard, { vendor: v }), "menu", ["Kitchen rail", "Menu", "Sections", "Specials", "Service"]],
  ["ReorderDashboard", (v) => createElement(ReorderDashboard, { vendor: v }), "reorder", ["Queue", "Catalogue", "Delivery windows", "Settings"]],
  ["PharmacyDashboard", (v) => createElement(PharmacyDashboard, { vendor: v }), "pharmacy", ["Consults", "Shelf", "Dispensing", "Settings", "RX-7K2M4P"]],
];

let failed = 0;
for (const [name, render, flow, expects] of cases) {
  try {
    const html = renderToStaticMarkup(render(makeVendor(flow)));
    const missing = expects.filter((e) => !html.includes(e));
    if (missing.length) {
      failed++;
      console.log(`FAIL  ${name.padEnd(20)} missing: ${missing.join(", ")}`);
    } else {
      console.log(`PASS  ${name.padEnd(20)} rendered ${html.length} chars, all ${expects.length} markers found`);
    }
  } catch (e) {
    failed++;
    console.log(`FAIL  ${name.padEnd(20)} ${(e as Error).message}`);
  }
}
process.exit(failed ? 1 : 0);
