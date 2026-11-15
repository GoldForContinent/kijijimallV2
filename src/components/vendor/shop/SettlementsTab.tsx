"use client";

import { useState } from "react";
import { Bell, Package, Flame, SlidersHorizontal, CircleDollarSign, Plus, Search, Check, X, Pencil, Tag, LayoutGrid, ChevronUp, ChevronDown, AlertTriangle, Truck, Clock } from "lucide-react";
import { cn, ksh, hoursLeft, timeAgo } from "@/lib/utils";
import { Button, Card, EmptyState, Field, Toast, inputCls } from "@/components/ui";
import { StatusPill, OrderItems } from "../VendorShell";
import type { VData, VOrder, VProduct, Act } from "../shared";
import { isActive } from "../shared";


export function SettlementsTab({ data }: { data: VData }) {
  const balance = data.feeBalance;
  const open = data.fees.filter((f) => f.status === "accrued" || f.status === "disputed");
  const settled = data.fees.filter((f) => f.status === "settled");
  const waived = data.fees.filter((f) => f.status === "waived");
  const openTotal = open.reduce((a, f) => a + f.platformFee, 0);

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-display text-lg font-extrabold">KijijiMall fees</h2>
        <span className="font-bold" style={{ color: "var(--km-accent)" }}>
          KSh {openTotal} outstanding
        </span>
      </div>
      <p className="text-sm text-quiet mb-6">
        Customer payments go straight to your M-Pesa till. What KijijiMall charges for the sale is the
        difference between your price and the platform fee shown here â€” that difference is what you owe us,
        and it is listed line by line so there is never a surprise. The payment terms are in your
        KijijiMall vendor agreement.
      </p>

      <div className="grid grid-cols-2 gap-4 mb-6 sm:grid-cols-4">
        <div className="rounded-(--radius-md) border border-edge p-4">
          <p className="text-[11px] font-bold text-quiet uppercase">You owe now</p>
          <p className="text-xl font-extrabold">KSh {balance.balance}</p>
          <p className="text-xs text-quiet">{open.length} orders</p>
        </div>
        <div className="rounded-(--radius-md) border border-edge p-4">
          <p className="text-[11px] font-bold text-quiet uppercase">Past due</p>
          <p className="text-xl font-extrabold text-amber-600">KSh {balance.overdue}</p>
          <p className="text-xs text-quiet">
            {balance.oldestDays > 0 ? `oldest is ${balance.oldestDays} days` : "all within terms"}
          </p>
        </div>
        <div className="rounded-(--radius-md) border border-edge p-4">
          <p className="text-[11px] font-bold text-quiet uppercase">Paid to us</p>
          <p className="text-xl font-extrabold">KSh {balance.paid}</p>
          <p className="text-xs text-quiet">{settled.length} orders settled</p>
        </div>
        <div className="rounded-(--radius-md) border border-edge p-4">
          <p className="text-[11px] font-bold text-quiet uppercase">Earned for us</p>
          <p className="text-xl font-extrabold">KSh {balance.accrued + balance.settled}</p>
          <p className="text-xs text-quiet">{balance.orders} sales</p>
        </div>
      </div>

      {balance.balance > 0 && (
        <div className="mb-6 rounded-(--radius-md) border border-(--km-accent)/40 bg-(--km-accent)/5 p-4">
          <p className="text-sm font-bold">How to pay</p>
          <p className="mt-1 text-xs text-quiet">
            Send the outstanding amount to the KijijiMall M-Pesa till shown on your statement, or ask
            your account manager for the paybill number. Payments are matched to your oldest fees first.
          </p>
        </div>
      )}

      <div className="space-y-2">
        {data.fees.length === 0 ? (
          <p className="text-sm text-quiet text-center py-4">
            No fees yet â€” they appear here after a sale is delivered and paid.
          </p>
        ) : (
          <ul className="space-y-2">
            {data.fees.slice(0, 40).map((f) => (
              <li
                key={f.id}
                className={cn(
                  "flex items-center justify-between gap-3 p-3 rounded-(--radius-md) border",
                  f.status === "accrued" || f.status === "disputed"
                    ? "border-edge bg-surface"
                    : "border-edge bg-mist/40"
                )}
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold">
                    {f.kind === "order_fee" ? "Platform fee on a sale" : f.kind}
                    {f.plan ? <span className="text-quiet font-normal"> Â· {f.plan}</span> : null}
                  </p>
                  <p className="text-xs text-quiet">
                    {f.accruedOn} Â· order total KSh {f.orderTotal} Â·{" "}
                    {f.status === "accrued"
                      ? f.dueAt
                        ? `due ${new Date(f.dueAt).toLocaleDateString()}`
                        : "due on delivery"
                      : f.status === "settled"
                        ? `paid ${f.paidAt ? new Date(f.paidAt).toLocaleDateString() : ""}`
                        : f.status}
                  </p>
                </div>
                <span
                  className={cn(
                    "font-bold",
                    f.status === "accrued" || f.status === "disputed" ? "" : "text-quiet"
                  )}
                  style={
                    f.status === "accrued" || f.status === "disputed"
                      ? { color: "var(--km-accent)" }
                      : undefined
                  }
                >
                  KSh {f.platformFee}
                </span>
              </li>
            ))}
          </ul>
        )}

        {waived.length > 0 && (
          <p className="mt-4 text-xs text-quiet">
            {waived.length} line{waived.length === 1 ? "" : "s"} were written off by KijijiMall and are
            not payable.
          </p>
        )}
      </div>
    </Card>
  );
}

/* ---------------- settings ---------------- */


