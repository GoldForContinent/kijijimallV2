"use client";

import { useState, useEffect, useMemo } from "react";
import { LayoutDashboard, ClipboardList, Bike, Receipt, BadgeCheck, Stethoscope, Layers, Flame, Boxes, Palette, Home, Search, Check, X, AlertTriangle, Clock, Phone, MessageCircle, Eye, RefreshCw, ShieldCheck, TrendingUp, MapPin, Plus, Trash2, Star, ChevronRight, ChevronDown, DollarSign, Inbox, Store as StoreIcon, CheckCircle2, XCircle, AlertCircle, CreditCard, Building, ChefHat, RotateCcw, CalendarCheck, Timer, Download, FileText, Users, HandCoins } from "lucide-react";
import { cn, ksh, timeAgo } from "@/lib/utils";
import { Button, Card, Chip, EmptyState, Field, Notice, Skeleton, SkeletonCircle, SkeletonText, inputCls } from "@/components/ui";
import type { AData, AStore, AHousing, AViewingRequest, AKitchenOrder, AOrder, AConsultation, AListing, ARider } from "./adminTypes";
import { Tile, PanelHead, Input, ColorInput, IconBtn } from "./adminShared";


export function FinanceTab({ data, act }: { data: AData; act: (a: string, p?: Record<string, unknown>) => Promise<boolean> }) {
  const f = data.finance;
  const totalPendingPayout = f.storeLedger
    .filter((s) => s.payoutStatus !== "settled" && s.netPayout > 0)
    .reduce((sum, s) => sum + s.netPayout, 0);

  return (
    <div className="space-y-4">
      {/* Financial KPIs */}
      <div className="grid gap-3 sm:grid-cols-4">
        <Tile icon={<Receipt className="h-4 w-4" />} label="Delivered GMV" value={ksh(f.gmv)} sub="Excludes cancelled orders" accent />
        <Tile
          icon={<DollarSign className="h-4 w-4" />}
          label={`Platform Cut (${f.commissionRate}%)`}
          value={ksh(f.platformCommission)}
          sub="Earned platform fees"
        />
        <Tile icon={<Bike className="h-4 w-4" />} label="Rider Delivery Fees" value={ksh(f.deliveryFees)} sub="Disbursed to logistics" />
        <Tile icon={<CreditCard className="h-4 w-4" />} label="Net Merchant Payable" value={ksh(f.vendorNet)} sub="Total owed to vendors" />
      </div>

      {/* Payment Rails Split */}
      <Card className="p-5">
        <PanelHead title="Payment Rail Breakdown" sub="M-Pesa STK push vs Cash on Delivery collection across neighbourhoods." />
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-(--radius-md) border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-500/20 dark:bg-emerald-500/5">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              M-Pesa Digital Receipts
            </p>
            <p className="price mt-1 font-display text-xl font-extrabold">{ksh(f.mpesaTotal)}</p>
            <p className="mt-1 text-xs text-quiet">Direct to PataKaribu Till #{data.settings.mpesaTill}</p>
          </div>

          <div className="rounded-(--radius-md) border border-amber-200 bg-amber-50/50 p-4 dark:border-amber-500/20 dark:bg-amber-500/5">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              Cash on Delivery (COD) Handled
            </p>
            <p className="price mt-1 font-display text-xl font-extrabold">{ksh(f.codTotal)}</p>
            <p className="mt-1 text-xs text-quiet">Collected in person by riders at customer gates</p>
          </div>
        </div>
      </Card>

      {/* Merchant Payout Ledger */}
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <PanelHead
            title="Merchant Payouts Ledger"
            sub="Three-way automated commission split. Pay vendors their net sales (Gross Sales - Platform Commission)."
          />
          <span className="price text-xs font-extrabold text-quiet">
            Pending Payouts: <span className="text-body font-bold">{ksh(totalPendingPayout)}</span>
          </span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-edge text-[10px] font-extrabold uppercase tracking-wider text-quiet">
                <th className="pb-2">Merchant Store</th>
                <th className="pb-2">Flow</th>
                <th className="pb-2">Completed Orders</th>
                <th className="pb-2">Gross Sales</th>
                <th className="pb-2">Platform Cut ({f.commissionRate}%)</th>
                <th className="pb-2">Net Due to Vendor</th>
                <th className="pb-2">Status</th>
                <th className="pb-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-edge">
              {f.storeLedger.map((s) => (
                <tr key={s.storeId} className="py-2.5">
                  <td className="py-3 font-bold text-body">{s.storeName}</td>
                  <td className="py-3">
                    <span className="rounded-full bg-mist px-2 py-0.5 text-[10px] font-bold text-quiet uppercase">
                      {s.flowType}
                    </span>
                  </td>
                  <td className="py-3 price font-extrabold">{s.orderCount}</td>
                  <td className="py-3 price">{ksh(s.grossSales)}</td>
                  <td className="py-3 price text-quiet">{ksh(s.commission)}</td>
                  <td className="py-3 price font-extrabold text-body">{ksh(s.netPayout)}</td>
                  <td className="py-3">
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-extrabold",
                        s.payoutStatus === "settled"
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                          : "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
                      )}
                    >
                      {s.payoutStatus === "settled" ? "Settled" : "Pending"}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    {s.grossSales > 0 ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="!py-1 !text-[11px]"
                        onClick={() =>
                          act("storePayoutMark", {
                            storeId: s.storeId,
                            status: s.payoutStatus === "settled" ? "pending" : "paid",
                          })
                        }
                      >
                        {s.payoutStatus === "settled" ? "Mark Pending" : "Mark Paid"}
                      </Button>
                    ) : (
                      <span className="text-[11px] text-quiet">No sales yet</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

/* ================= STORE MONETIZATION TAB ================= */

const PLAN_LABELS: Record<string, { label: string; hint: string }> = {
  markup: { label: "Markup (spread)", hint: "Customer pays base + fee. Good for groceries / minimarts." },
  commission: { label: "Commission %", hint: "Customer pays vendor's price, you take % from payout. Good for electronics." },
  subscription: { label: "Subscription + commission", hint: "Flat monthly fee + small commission. Good for clothing boutiques." },
  lead_fee: { label: "Lead / booking fee", hint: "Fee per confirmed booking. Good for services (fundi, salon)." },
  free: { label: "Free", hint: "No fee â€” e.g. pharmacy or listing-only sellers." },
};



