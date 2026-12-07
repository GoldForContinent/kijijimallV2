"use client";

import { useState } from "react";
import { Bell, Package, Flame, SlidersHorizontal, CircleDollarSign, Plus, Search, Check, X, Pencil, Tag, LayoutGrid, ChevronUp, ChevronDown, AlertTriangle, Truck, Clock } from "lucide-react";
import { cn, ksh, hoursLeft, timeAgo } from "@/lib/utils";
import { Button, Card, EmptyState, Field, Toast, inputCls } from "@/components/ui";
import { StatusPill, OrderItems } from "../VendorShell";
import type { VData, VOrder, VProduct, Act } from "../shared";
import { isActive } from "../shared";


export function PackQueue({ data, act }: { data: VData; act: Act }) {
  const active = data.orders.filter((o) => isActive(o.status));
  const past = data.orders.filter((o) => !isActive(o.status));

  return (
    <>
      {active.length === 0 && (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="Nothing waiting to be packed"
          sub="New orders land here with a notification. Keep this tab open during trading hours."
        />
      )}

      {active.map((o) => (
        <PackCard key={o.id} o={o} riders={data.riders} act={act} />
      ))}

      {past.length > 0 && (
        <>
          <p className="pt-3 text-[11px] font-extrabold uppercase tracking-wider text-quiet">Recent</p>
          {past.slice(0, 8).map((o) => (
            <div
              key={o.id}
              className="flex items-center justify-between gap-3 rounded-(--radius-md) border border-edge bg-surface/60 p-3.5 text-sm"
            >
              <span className="price font-bold">{o.orderNo}</span>
              <span className="hidden text-xs text-quiet sm:inline">{o.customerName}</span>
              <StatusPill order={o} />
              <span className="price font-extrabold">{ksh(o.total)}</span>
            </div>
          ))}
        </>
      )}
    </>
  );
}

function PackCard({
  o,
  riders,
  act,
}: {
  o: VOrder;
  riders: VData["riders"];
  act: Act;
}) {
  const [riderId, setRiderId] = useState<number>(0);
  const [otp, setOtp] = useState("");
  const [otpErr, setOtpErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const canAccept = o.paymentMethod === "cod" || o.paymentStatus === "paid";

  const run = async (a: string, p: Record<string, unknown> = {}) => {
    setBusy(true);
    await act(a, p);
    setBusy(false);
  };

  return (
    <Card className="anim-fade-up p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="price font-display text-sm font-extrabold">{o.orderNo}</span>
          <span className="ml-2 text-xs text-quiet">{timeAgo(o.createdAt)}</span>
        </div>
        <StatusPill order={o} />
      </div>
      <p className="mt-1.5 text-sm font-semibold">
        {o.customerName} <span className="font-normal text-quiet">· {o.address}</span>
      </p>
      {o.notes && (
        <p className="mt-2 rounded-(--radius-sm) bg-amber-50 p-2.5 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
          Note: {o.notes}
        </p>
      )}
      <OrderItems order={o} />
      <div className="mt-2.5 flex items-center justify-between text-sm">
        <span className="text-xs font-bold text-quiet">
          {o.paymentMethod === "mpesa"
            ? `M-Pesa ${o.paymentStatus === "paid" ? "paid ✓" : "pending"}`
            : "Pay on delivery"}
        </span>
        <span className="price font-display font-extrabold">{ksh(o.total)}</span>
      </div>

      {o.paymentMethod !== "cod" && (
        <div className="mt-2 rounded-(--radius-sm) border border-edge bg-surface2 p-2.5 text-xs">
          {o.paymentReference ? (
            <p className="flex items-center justify-between gap-2">
              <span className="text-quiet">Payment code</span>
              <span className="price font-extrabold">{o.paymentReference}</span>
            </p>
          ) : (
            <p className="text-quiet">Waiting for the customer&apos;s payment code.</p>
          )}
          {o.paymentStatus === "paid" && (
            <p className="mt-1 font-bold text-emerald-700 dark:text-emerald-300">Payment confirmed by you.</p>
          )}
        </div>
      )}

      {o.paymentStatus !== "paid" && o.status !== "cancelled" && o.status !== "rejected" && (
        <Button
          onClick={() => run("markPaid", { orderId: o.id })}
          disabled={busy}
          variant="outline"
          full
          className="mt-2.5"
        >
          <Check className="h-4 w-4" /> Confirm payment received
        </Button>
      )}

      <div className="mt-3.5 space-y-2">
        {o.status === "placed" && (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              <Button onClick={() => run("reject", { orderId: o.id })} disabled={busy} variant="outline" full>
                Reject
              </Button>
              <Button onClick={() => run("accept", { orderId: o.id })} disabled={busy || !canAccept} full>
                Accept order
              </Button>
            </div>
            {!canAccept && (
              <p className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                Check the payment in your statement, then confirm it before accepting.
              </p>
            )}
          </>
        )}

        {o.status === "accepted" && (
          <div className="flex flex-wrap items-center gap-2">
            {riders.length > 0 && <RiderSelect riders={riders} value={riderId} onChange={setRiderId} />}
            <Button
              onClick={() => run("ready", { orderId: o.id, ...(riders.length > 0 && riderId ? { riderId } : {}) })}
              disabled={busy}
              className="flex-1"
            >
              {riderId ? "Packed · hand to rider" : "Packed · list for riders"}
            </Button>
          </div>
        )}

        {o.status === "ready" && (
          o.riderId ? (
            <Button onClick={() => run("pickup", { orderId: o.id })} disabled={busy} variant="ink" full>
              Rider picked up · on the way
            </Button>
          ) : (
            <p className="rounded-(--radius-sm) bg-mist/70 px-3 py-2 text-center text-[11px] font-bold text-quiet">
              Packed and waiting for a rider to claim it.
            </p>
          )
        )}

        {o.status === "on_the_way" && (
          <div>
            <div className="flex gap-2.5">
              <input
                value={otp}
                onChange={(e) => {
                  setOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
                  setOtpErr(false);
                }}
                inputMode="numeric"
                placeholder="6-digit delivery code"
                className={cn(
                  "price flex-1 rounded-full border bg-surface2 px-4 py-3 text-sm font-bold outline-none transition placeholder:text-faint focus:bg-surface",
                  otpErr ? "border-rose-400" : "border-edge focus:border-(--km-primary)"
                )}
              />
              <Button
                onClick={async () => {
                  if (otp !== o.deliveryOtp) return setOtpErr(true);
                  await run("deliver", { orderId: o.id });
                }}
                disabled={busy || otp.length !== 6}
                size="lg"
              >
                <Check className="h-4 w-4" /> Delivered
              </Button>
            </div>
            {otpErr && (
              <p className="mt-1.5 text-xs font-bold text-rose-600 dark:text-rose-400">
                Code doesn&apos;t match. Ask the customer again.
              </p>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}

function RiderSelect({
  riders,
  value,
  onChange,
}: {
  riders: { id: number; name: string }[];
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="rounded-full border border-edge bg-surface2 px-4 py-2.5 text-xs font-bold outline-none transition focus:border-(--km-primary)"
    >
      <option value={0}>Rider pool (unassigned)</option>
      {riders.map((r) => (
        <option key={r.id} value={r.id}>
          {r.name}
        </option>
      ))}
    </select>
  );
}

/* ---------------- shelf (inventory grid) ---------------- */


