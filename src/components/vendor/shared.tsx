"use client";

import { useCallback, useEffect, useState } from "react";

/* ==========================================================================
   Shared vendor plumbing.

   The three dashboards (shop / menu / reorder) are deliberately *different
   screens*, not one screen with flags. What they share is data loading, the
   action dispatcher, the new-order alert and a couple of small tiles — so
   those live here and the dashboards stay about their own work.
   ========================================================================== */

export interface VItem {
  name: string;
  price: number;
  qty: number;
  options?: string;
}

export interface VOrder {
  id: number;
  orderNo: string;
  status: string;
  flowType: string;
  customerName: string;
  customerPhone: string;
  address: string;
  notes: string;
  items: VItem[];
  total: number;
  paymentMethod: string;
  paymentStatus: string;
  paymentReference: string;
  deliveryOtp: string;
  riderId: number | null;
  platformFee?: number;
  statusLog: { status: string; at: string; note?: string }[];
  createdAt: string;
}

export interface VProductOption {
  id: string;
  label: string;
  required: boolean;
  choices: { label: string; price: number }[];
}

export interface VProduct {
  id: number;
  name: string;
  description: string | null;
  price: number;
  basePrice?: number;
  platformFee?: number;
  stock: number;
  categoryId: number | null;
  categoryName: string;
  image: string | null;
  options: VProductOption[];
}

export interface VStore {
  id: number;
  name: string;
  slug: string;
  tagline: string;
  /* where customers send the money */
  mpesaTill: string;
  paymentProvider: string;
  paybillNumber: string;
  paymentAccountNumber: string;
  paymentBankName: string;
  paymentAccountName: string;
  paymentInstructions: string;
  /* who the vendor is, for the agreement */
  legalName: string;
  registrationNumber: string;
  feePhone: string;
  isOpen: boolean;
  deliveryFee: number;
  minOrder: number;
  prepMinutes: number;
  flowType: string;
  group: string;
  status: string;
  isVerified: boolean;
  businessTypeName: string;
}

export interface VConsult {
  id: number;
  ref: string;
  kind: "consult" | "prescription";
  customerName: string;
  customerPhone: string;
  symptoms: string;
  hasImage: boolean;
  image: string | null;
  status: "pending" | "approved" | "rejected" | "dispensed";
  note: string;
  items: { productId: number; name: string; price: number; qty: number }[];
  createdAt: string;
}

export interface VData {
  store: VStore;
  orders: VOrder[];
  categories: { id: number; name: string; parentId?: number | null }[];
  products: VProduct[];
  deals: {
    id: number;
    productId: number;
    productName: string;
    price: number;
    stockLimit: number;
    sold: number;
    endsAt: string;
  }[];
  riders: { id: number; name: string; phone: string }[];
  deliveryWindows: string[];
  consultations: VConsult[];
  settlements: { id: number; platformFee: number; status: string; dueAt: string | null; createdAt: string }[];
  /* the platform's fee on this vendor's sales — what they owe us */
  fees: {
    id: number;
    orderId: number | null;
    platformFee: number;
    orderTotal: number;
    baseAmount: number;
    plan: string | null;
    kind: string;
    status: string;
    dueAt: string | null;
    paidAt: string | null;
    accruedOn: string;
    createdAt: string;
  }[];
  feeBalance: {
    storeId: number;
    accrued: number;
    settled: number;
    waived: number;
    disputed: number;
    paid: number;
    balance: number;
    overdue: number;
    oldestDays: number;
    orders: number;
  };
  /* the vendor agreement: whether they still have to sign */
  agreement: {
    required: boolean;
    accepted: boolean;
    acceptedAt: string | null;
    acceptedVersion: string | null;
    title: string | null;
  };
  today: { orders: number; revenue: number; pending: number; unitsSold: number };
}

export type Act = (action: string, payload?: Record<string, unknown>) => Promise<boolean>;

const ACTIVE = (s: string) => !["delivered", "cancelled", "rejected"].includes(s);

export function isActive(status: string) {
  return ACTIVE(status);
}

/**
 * Loads the vendor payload, polls it, exposes the action dispatcher and the
 * audio ping for a newly placed order. Every dashboard starts with this.
 */
export function useVendorData() {
  const [data, setData] = useState<VData | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [sound, setSound] = useState(true);
  const [ack, setAck] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/vendor?t=" + Date.now(), { cache: "no-store" });
      return res.json();
    } catch {
      return { ok: false, error: "Network problem. Retrying…" };
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    load().then((json) => {
      if (cancelled) return;
      if (!json.ok) {
        setErr(json.error ?? "Could not load dashboard");
        return;
      }
      setData(json.data);
      setErr(null);
    });
    const t = setInterval(() => {
      load().then((json) => {
        if (cancelled) return;
        if (!json.ok) {
          setErr(json.error ?? "Could not load dashboard");
          return;
        }
        setData(json.data);
        setErr(null);
      });
    }, 5000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [load]);

  const act: Act = async (action, payload = {}) => {
    try {
      const res = await fetch("/api/vendor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...payload }),
      });
      const json = await res.json();
      if (!json.ok) {
        setErr(json.error ?? "Action failed");
        setTimeout(() => setErr(null), 3500);
        return false;
      }
      const data = await load();
      if (!data.ok) {
        setErr(data.error ?? "Could not load dashboard");
        return false;
      }
      setData(data.data);
      setErr(null);
      return true;
    } catch {
      setErr("Network problem. Action not saved.");
      setTimeout(() => setErr(null), 3500);
      return false;
    }
  };

  const placed = data?.orders.find((o) => o.status === "placed");
  const placedId = placed?.id;
  const showAlert = !!placed && !ack;

  useEffect(() => {
    if (!placedId || !sound) return;
    let ctx: AudioContext | null = null;
    const play = () => {
      try {
        if (!ctx) ctx = new AudioContext();
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.connect(g);
        g.connect(ctx.destination);
        o.frequency.value = 830;
        g.gain.value = 0.06;
        o.start();
        o.stop(ctx.currentTime + 0.22);
      } catch {
        /* audio unavailable */
      }
    };
    play();
    const t = setInterval(play, 1800);
    return () => {
      clearInterval(t);
      ctx?.close().catch(() => undefined);
    };
  }, [placedId, sound]);

  return {
    data,
    err,
    setErr,
    act,
    sound,
    setSound,
    placed,
    showAlert,
    ack: () => setAck(true),
  };
}

/** Reads the trailing number from an order number so the alert can say
    "3 new orders" rather than just the latest one. */
export function countPlaced(orders: VOrder[]): number {
  return orders.filter((o) => o.status === "placed").length;
}
