"use client";

import { CheckCircle2, KeyRound, MapPin, Phone, Store } from "lucide-react";
import { cn, ksh, timeAgo } from "@/lib/utils";
import { Button, Card } from "@/components/ui";
import type { RJob } from "./riderTypes";

export function JobCard({
  job,
  store,
  isHistory,
  busy,
  otp,
  setOtp,
  onClaim,
  onDeliver,
  onReportIssue,
}: {
  job: RJob;
  store: { name: string; slug: string; phone: string } | undefined;
  isHistory?: boolean;
  busy: number | null;
  otp: Record<number, string>;
  setOtp: (v: (prev: Record<number, string>) => Record<number, string>) => void;
  onClaim?: () => void;
  onDeliver?: (otpValue: string) => void;
  onReportIssue?: () => void;
}) {
  const isDelivering = job.status === "on_the_way";
  const isReady = job.status === "ready";
  return (
    <Card key={job.id} className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="price font-extrabold">{job.orderNo}</span>
            <span className="rounded-full bg-mist px-2 py-0.5 text-[10px] font-bold uppercase text-quiet">
              {job.flowType}
            </span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[10px] font-extrabold",
                isDelivering
                  ? "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300"
                  : isReady
                    ? "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300"
                    : "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
              )}
            >
              {isDelivering ? "ON THE WAY" : isReady ? "READY FOR PICKUP" : job.status.toUpperCase()}
            </span>
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-quiet">
            <Store className="h-3.5 w-3.5" /> {store?.name ?? "Store"} • {timeAgo(job.createdAt)}
          </p>
        </div>
        <span className="price font-display text-lg font-extrabold">{ksh(job.total)}</span>
      </div>

      <div className="mt-3 rounded-(--radius-md) bg-surface2 p-3">
        <p className="text-xs font-extrabold">Customer</p>
        <p className="mt-1 text-sm font-bold">{job.customerName}</p>
        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-quiet">
          <Phone className="h-3.5 w-3.5" /> <a href={`tel:${job.customerPhone}`}>{job.customerPhone}</a>
        </p>
        <p className="mt-1.5 flex items-start gap-1.5 text-xs text-quiet">
          <MapPin className="h-3.5 w-3.5 mt-0.5" /> <span>{job.address || "No address provided"}</span>
        </p>
        {job.notes && <p className="mt-1 text-xs italic text-quiet">Note: “{job.notes}”</p>}
      </div>

      <div className="mt-3 space-y-1.5">
        <p className="text-[10px] font-extrabold uppercase tracking-wider text-quiet">Items ({job.itemCount})</p>
        {job.items.map((it, idx) => (
          <div key={idx} className="flex justify-between text-xs">
            <span>
              <span className="font-bold">{it.qty}x</span> {it.name}
              {it.options && <span className="text-quiet"> ({it.options})</span>}
            </span>
            <span className="price font-bold">{ksh(it.price * it.qty)}</span>
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-(--radius-sm) border border-edge bg-surface p-2.5 text-xs">
        <div>
          <span className="text-quiet">Subtotal</span> <span className="price font-bold">{ksh(job.subtotal)}</span> •{" "}
          <span className="text-quiet">Delivery</span> <span className="price font-bold">{ksh(job.deliveryFee)}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="rounded-full bg-mist px-2 py-0.5 text-[10px] font-bold uppercase text-quiet">
            {job.paymentMethod}
          </span>
          <span className="rounded-full bg-mist px-2 py-0.5 text-[10px] font-bold uppercase text-quiet">
            {job.paymentStatus}
          </span>
        </div>
      </div>

      {!isHistory && isReady && (
        <Button full className="mt-3" onClick={onClaim} disabled={busy === job.id}>
          {busy === job.id ? "Claiming…" : "Claim & start delivery"}
        </Button>
      )}

      {!isHistory && isDelivering && (
        <div className="mt-3 space-y-2">
          <div className="flex items-center gap-2 rounded-(--radius-md) border border-edge bg-surface2 p-2.5">
            <KeyRound className="h-4 w-4" style={{ color: "var(--km-primary)" }} />
            <input
              value={otp[job.id] ?? ""}
              onChange={(e) => setOtp((s) => ({ ...s, [job.id]: e.target.value.replace(/\D/g, "").slice(0, 6) }))}
              placeholder="Enter 6-digit delivery code"
              className="w-full bg-transparent text-sm outline-none placeholder:text-faint"
              maxLength={6}
            />
          </div>
          <Button
            full
            onClick={() => onDeliver && onDeliver((otp[job.id] ?? "").trim())}
            disabled={busy === job.id || !(otp[job.id] ?? "").trim()}
          >
            {busy === job.id ? "Verifying…" : "Mark delivered with OTP"}
          </Button>
          <p className="text-center text-[11px] text-quiet">Only hand over when the customer shares the code shown on their order.</p>
        </div>
      )}

      {!isHistory && isDelivering && onReportIssue && (
        <Button
          full
          className="mt-3 border border-amber-200 text-amber-700 hover:bg-amber-50 dark:border-amber-500/20 dark:text-amber-400"
          onClick={onReportIssue}
          disabled={busy === job.id}
        >
          {busy === job.id ? "Reporting…" : "Report issue with this delivery"}
        </Button>
      )}

      {job.status === "delivered" && (
        <div className="mt-3 flex items-center justify-center gap-1.5 rounded-(--radius-sm) bg-emerald-50 p-2 text-xs font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4" /> Delivered — job complete
        </div>
      )}
    </Card>
  );
}
