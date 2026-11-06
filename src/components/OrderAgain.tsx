"use client";

import { RotateCcw, ShoppingBag } from "lucide-react";
import { useCart, type CartLine } from "./cart/CartContext";
import { ksh } from "@/lib/utils";
import { Card } from "./ui";

export interface PastOrder {
  id: number;
  orderNo: string;
  total: number;
  status: string;
  createdAt: string;
  storeName: string;
  items: Array<
    Pick<CartLine, "productId" | "dealId" | "name" | "image" | "price" | "options" | "storeId" | "storeSlug" | "storeName">
  >;
}

export function OrderAgain({ orders }: { orders: PastOrder[] }) {
  const { loadOrderAgain } = useCart();
  if (orders.length === 0) return null;

  const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-KE", { day: "numeric", month: "short" });

  return (
    <div className="grid gap-3.5 md:grid-cols-2">
      {orders.map((o) => (
        <Card key={o.id} className="flex items-center justify-between gap-3 p-4">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-quiet">
              <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {o.storeName} · {fmt(o.createdAt)}
              </span>
            </p>
            <p className="mt-1 truncate text-sm font-bold">
              {o.items.length} item{o.items.length > 1 ? "s" : ""} · {ksh(o.total)}
            </p>
          </div>
          <button
            onClick={() => loadOrderAgain(o.items)}
            className="tap flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-extrabold text-white transition hover:brightness-110"
            style={{ background: "var(--km-primary)" }}
          >
            <RotateCcw className="h-3.5 w-3.5" /> Order again
          </button>
        </Card>
      ))}
    </div>
  );
}
