"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Bell,
  Store,
  Volume2,
  VolumeX,
  CheckCircle2,
  Clock,
  XCircle,
  Truck,
  Package,
  ChefHat,
} from "lucide-react";
import { cn, ksh, timeAgo } from "@/lib/utils";
import { Button, Card } from "@/components/ui";
import type { VData, VOrder } from "./shared";

export function StatusPill({ order }: { order: VOrder }) {
  const map: Record<string, { label: string; cls: string; icon: React.ReactNode }> = {
    placed: { label: "New", cls: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300", icon: <Bell className="h-3 w-3" /> },
    accepted: { label: "Accepted", cls: "bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300", icon: <CheckCircle2 className="h-3 w-3" /> },
    preparing: { label: "Cooking", cls: "bg-orange-100 text-orange-800 dark:bg-orange-500/15 dark:text-orange-300", icon: <ChefHat className="h-3 w-3" /> },
    ready: { label: "Ready", cls: "bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300", icon: <Package className="h-3 w-3" /> },
    on_the_way: { label: "On the way", cls: "bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300", icon: <Truck className="h-3 w-3" /> },
    delivered: { label: "Delivered", cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300", icon: <CheckCircle2 className="h-3 w-3" /> },
    cancelled: { label: "Cancelled", cls: "bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300", icon: <XCircle className="h-3 w-3" /> },
    rejected: { label: "Rejected", cls: "bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300", icon: <XCircle className="h-3 w-3" /> },
  };
  const s = map[order.status] || { label: order.status, cls: "bg-mist text-body/70", icon: <Clock className="h-3 w-3" /> };
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold", s.cls)}>
      {s.icon}
      {s.label}
    </span>
  );
}

export function OrderItems({ order }: { order: VOrder }) {
  return (
    <div className="mt-2.5 space-y-1.5">
      {order.items.map((item, i) => (
        <div key={i} className="flex items-start justify-between gap-2 text-sm">
          <div className="min-w-0">
            <p className="font-semibold">
              <span className="text-quiet">{item.qty}x</span> {item.name}
            </p>
            {item.options && <p className="text-[11px] text-quiet">{item.options}</p>}
          </div>
          <span className="price font-bold">{ksh(item.price * item.qty)}</span>
        </div>
      ))}
    </div>
  );
}

export function NewOrderAlert({
  order,
  onAccept,
  onReject,
  onLater,
  onMarkPaid,
  acceptLabel = "Accept order",
}: {
  order: VOrder;
  onAccept: () => void;
  onReject: () => void;
  onLater: () => void;
  onMarkPaid: () => void;
  acceptLabel?: string;
}) {
  const canAccept = order.paymentMethod === "cod" || order.paymentStatus === "paid";
  return (
    <Card className="anim-pop mb-4 border-(--km-primary)/40 bg-(--km-primary)/5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="flex items-center gap-1.5 font-display font-extrabold">
            <Bell className="h-4 w-4" style={{ color: "var(--km-primary)" }} /> New order!
          </p>
          <p className="mt-0.5 text-xs text-quiet">
            {order.orderNo} · {order.customerName} · {timeAgo(order.createdAt)}
          </p>
        </div>
        <span className="price font-display text-lg font-extrabold">{ksh(order.total)}</span>
      </div>
      <OrderItems order={order} />
      {order.paymentMethod !== "cod" && (
        <div className="mt-3 rounded-(--radius-sm) border border-edge bg-surface2 p-2.5 text-xs">
          <p className="flex items-center justify-between gap-2">
            <span className="text-quiet">Payment code</span>
            <span className="price font-extrabold">{order.paymentReference || "Not provided"}</span>
          </p>
          <p className="mt-0.5 text-[11px] text-quiet">
            Check this code in your M-Pesa or bank statement before accepting.
          </p>
        </div>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button onClick={onReject} variant="outline" size="sm">
          Reject
        </Button>
        <Button onClick={onLater} variant="outline" size="sm">
          Later
        </Button>
        {order.paymentMethod !== "cod" && order.paymentStatus !== "paid" && (
          <Button onClick={onMarkPaid} variant="outline" size="sm">
            Confirm paid
          </Button>
        )}
        <Button onClick={onAccept} size="sm" disabled={!canAccept}>
          {acceptLabel}
        </Button>
      </div>
      {!canAccept && (
        <p className="mt-2 text-[11px] font-bold text-amber-700 dark:text-amber-300">
          Confirm the payment before accepting this order.
        </p>
      )}
    </Card>
  );
}

export function VendorShell({
  data,
  err,
  tabs,
  tab,
  setTab,
  sound,
  setSound,
  blurb,
  stats,
  alert,
  children,
}: {
  data: VData;
  err: string | null;
  tabs: { key: string; label: string; icon: React.ReactNode; badge?: number }[];
  tab: string;
  setTab: (k: string) => void;
  sound: boolean;
  setSound: (v: boolean) => void;
  blurb: string;
  stats: { icon: React.ReactNode; label: string; value: string; hot?: boolean }[];
  alert?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-5">
      {(!data.store.isVerified || data.store.status !== "approved") && (
        <div className="rounded-(--radius-md) border border-amber-300 bg-amber-50 px-4 py-3 dark:border-amber-500/30 dark:bg-amber-500/10">
          <p className="text-sm font-extrabold">Verification in progress</p>
          <p className="mt-0.5 text-xs text-quiet">
            You can finish setting up your store, payment details, and products now. Your store will go live for customers after admin verification.
          </p>
        </div>
      )}
      {data.agreement?.required && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-(--radius-md) border border-amber-300 bg-amber-50 px-4 py-3 dark:border-amber-500/30 dark:bg-amber-500/10">
          <div>
            <p className="text-sm font-extrabold">Your vendor agreement needs signing</p>
            <p className="mt-0.5 text-xs text-quiet">
              The PataKaribu vendor agreement sets the platform fee and how it is paid. Sign it so your
              store can trade and your fee account is settled on the agreed terms.
            </p>
          </div>
          <Link
            href="/vendor/agreement"
            className="tap shrink-0 rounded-full bg-ink px-4 py-2 text-xs font-extrabold text-white"
          >
            Read and sign
          </Link>
        </div>
      )}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-full tint">
              <Store className="h-4 w-4" />
            </span>
            <div>
              <p className="font-display text-lg font-extrabold">{data.store.name}</p>
              <p className="text-xs text-quiet">
                {data.store.businessTypeName} · {data.store.isOpen ? "Open" : "Closed"}
                {data.store.status === "pending" && " · Pending approval"}
              </p>
            </div>
          </div>
          <p className="mt-2 max-w-2xl text-sm text-quiet">{blurb}</p>
        </div>
        <button
          onClick={() => setSound(!sound)}
          className="tap flex items-center gap-1.5 rounded-full border border-edge px-3 py-1.5 text-xs font-bold text-body/70"
          aria-label="Toggle sound"
        >
          {sound ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          {sound ? "Sound on" : "Sound off"}
        </button>
      </header>

      {err && (
        <div className="rounded-(--radius-md) bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
          {err}
        </div>
      )}

      {alert}

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s, i) => (
          <Card key={i} className={cn("flex items-center gap-3 p-3.5", s.hot && "ring-1 ring-amber-400/40")}>
            <span className={cn("flex h-9 w-9 items-center justify-center rounded-full", s.hot ? "tint-accent" : "tint")}>
              {s.icon}
            </span>
            <div>
              <p className="text-[11px] font-bold text-quiet">{s.label}</p>
              <p className="price font-display text-lg font-extrabold">{s.value}</p>
            </div>
          </Card>
        ))}
      </div>

      <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "tap flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold transition",
              tab === t.key
                ? "bg-ink text-white"
                : "border border-edge text-body/70 hover:bg-mist/60"
            )}
          >
            {t.icon}
            {t.label}
            {t.badge && t.badge > 0 && (
              <span className={cn("ml-1 rounded-full px-1.5 text-[10px]", tab === t.key ? "bg-white/20" : "bg-ink/5")}>
                {t.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="space-y-3.5">{children}</div>
    </div>
  );
}
