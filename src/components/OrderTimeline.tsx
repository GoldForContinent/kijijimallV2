"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Phone, Bike, ArrowRight, Loader2 } from "lucide-react";
import { FLOW_STEPS, STATUS_META, statusIndex, isTerminal, ksh, type FlowType } from "@/lib/utils";
import { Confetti } from "./Confetti";
import { OrderTracker } from "./OrderTracker";
import { cn } from "@/lib/utils";

export interface OrderData {
  id: number;
  orderNo: string;
  status: string;
  flowType: string;
  items: Array<{ name: string; price: number; qty: number; options?: string }>;
  deliveryOtp: string;
  createdAt: string;
  statusLog: Array<{ status: string; at: string; note?: string }>;
  store: { name: string; slug: string; phone: string; isVerified: boolean };
  rider: { name: string; phone: string } | null;
}

export function OrderTimeline({
  initial,
  isNew,
  token,
}: {
  initial: OrderData;
  isNew: boolean;
  token?: string;
}) {
  const [data, setData] = useState<OrderData>(initial);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const canCancel = data.status === "placed" || data.status === "accepted";

  const cancel = async () => {
    if (!window.confirm("Cancel this order? The store will be notified.")) return;
    setCancelling(true);
    setCancelError(null);
    try {
      const res = await fetch(`/api/orders/${data.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel" }),
      });
      const json = await res.json();
      if (!json.ok) {
        setCancelError(json.error ?? "Could not cancel this order.");
        return;
      }
      setData((prev) => ({
        ...prev,
        status: "cancelled",
        statusLog: [...prev.statusLog, { status: "cancelled", at: new Date().toISOString(), note: "Cancelled by customer" }],
      }));
    } catch {
      setCancelError("Network problem. Check your connection and try again.");
    } finally {
      setCancelling(false);
    }
  };

  useEffect(() => {
    if (isTerminal(data.status)) return;
    const t = setInterval(async () => {
      try {
        const qs = new URLSearchParams({ ts: String(Date.now()) });
        if (token) qs.set("t", token);
        const res = await fetch(`/api/orders/${data.id}?${qs.toString()}`, { cache: "no-store" });
        if (res.ok) {
          const json = await res.json();
          if (json.ok) setData(json.data);
        }
      } catch {
        /* keep last known state */
      }
    }, 4000);
    return () => clearInterval(t);
  }, [data.id, data.status, token]);

  const steps = FLOW_STEPS[(data.flowType as FlowType) ?? "shop"] ?? FLOW_STEPS.shop;
  const cur = statusIndex((data.flowType as FlowType) ?? "shop", data.status);
  const terminal = isTerminal(data.status);
  const failed = data.status === "cancelled" || data.status === "rejected";

  const timeFor = (step: string) => {
    const entry = data.statusLog.find((l) => l.status === step);
    if (!entry) return null;
    return new Date(entry.at).toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit" });
  };

  return (
    <div className="mt-5">
      {isNew && <Confetti />}

      {failed ? (
        <div className="rounded-(--radius-lg) bg-rose-50 p-5 text-sm font-semibold text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
          This order was {data.status}. {data.statusLog[data.statusLog.length - 1]?.note}
        </div>
      ) : (
        <div className="card p-5">
          <ol className="relative space-y-0">
            {steps.map((step, i) => {
              const done = i < cur || terminal;
              const current = i === cur && !terminal;
              const label = STATUS_META[step]?.label ?? step;
              const time = timeFor(step);
              return (
                <li key={step} className="relative flex gap-3.5 pb-5 last:pb-0">
                  {i < steps.length - 1 && (
                    <span
                      className={cn(
                        "absolute left-[15px] top-8 h-[calc(100%-20px)] w-0.5 rounded",
                        !done && "bg-line"
                      )}
                      style={done ? { background: "var(--km-primary)" } : undefined}
                    />
                  )}
                  <span
                    className={cn(
                      "z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2",
                      done ? "border-transparent text-white" : current ? "border-2" : "border-edge bg-surface"
                    )}
                    style={
                      done
                        ? { background: "var(--km-primary)" }
                        : current
                          ? { borderColor: "var(--km-primary)", color: "var(--km-primary)" }
                          : undefined
                    }
                  >
                    {done ? (
                      <Check className="h-4 w-4" />
                    ) : current ? (
                      <Loader2 className="anim-spin h-4 w-4" />
                    ) : (
                      <span className="h-2 w-2 rounded-full bg-line" />
                    )}
                  </span>
                  <div className="flex flex-1 items-start justify-between gap-3 pt-1">
                    <div className="min-w-0">
                      <p className={cn("text-sm font-bold", !done && !current && "text-quiet")}>
                        {label}
                        {current && (
                          <span
                            className="ml-2 text-[10px] font-extrabold uppercase tracking-wider"
                            style={{ color: "var(--km-accent)" }}
                          >
                            now
                          </span>
                        )}
                      </p>
                      {current && (
                        <p className="mt-0.5 text-[11px] text-quiet">
                          {step === "placed" && "The store is confirming your order…"}
                          {step === "accepted" && "Store is packing your items…"}
                          {step === "preparing" && "The kitchen is on it…"}
                          {step === "ready" && "Handing over to your rider…"}
                          {step === "on_the_way" && "Rider is on the road. Keep your phone close."}
                        </p>
                      )}
                    </div>
                    {time && <span className="price shrink-0 text-[11px] font-bold text-quiet">{time}</span>}
                  </div>
                </li>
              );
            })}
          </ol>

          {/* OTP */}
          {!terminal && (
            <div className="relative mt-4 overflow-hidden rounded-(--radius-md) bg-ink p-4 text-center text-white">
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 opacity-60"
                style={{
                  background:
                    "radial-gradient(80% 120% at 50% 0%, color-mix(in srgb, var(--km-accent) 30%, transparent), transparent 60%)",
                }}
              />
              <div className="relative">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-white/50">
                  Delivery code: tell your rider
                </p>
                <p
                  className="font-display price mt-1.5 text-3xl font-extrabold tracking-[0.35em]"
                  style={{ color: "var(--km-accent)" }}
                >
                  {data.deliveryOtp}
                </p>
              </div>
            </div>
          )}

          {/* cancel — only before the kitchen hands it off */}
          {canCancel && (
            <div className="mt-4 rounded-(--radius-md) border border-rose-200 bg-rose-50/60 p-3 dark:border-rose-500/20 dark:bg-rose-500/10">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-bold text-rose-800 dark:text-rose-200">
                  Changed your mind? You can cancel while the store is still confirming.
                </p>
                <button
                  onClick={cancel}
                  disabled={cancelling}
                  className="tap rounded-full border border-rose-200 bg-surface px-4 py-2 text-xs font-extrabold text-rose-700 transition hover:border-rose-400 disabled:opacity-60"
                >
                  {cancelling ? "Cancelling…" : "Cancel order"}
                </button>
              </div>
              {cancelError && <p className="mt-2 text-xs font-bold text-rose-700 dark:text-rose-300">{cancelError}</p>}
            </div>
          )}

          {/* rider */}
          {data.rider && (
            <div className="tint mt-4 flex items-center gap-3 rounded-(--radius-md) p-4">
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white"
                style={{ background: "var(--km-primary)" }}
              >
                <Bike className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-extrabold">{data.rider.name}</p>
                <p className="text-xs opacity-70">Your PataKaribu rider</p>
              </div>
              <a
                href={`tel:${data.rider.phone}`}
                className="tap flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-extrabold text-white transition hover:brightness-110"
                style={{ background: "var(--km-primary)" }}
              >
                <Phone className="h-3.5 w-3.5" /> Call
              </a>
            </div>
          )}

          {terminal && data.status === "delivered" && (
            <div className="mt-4 flex items-center gap-2 rounded-(--radius-md) bg-emerald-50 p-4 text-sm font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
              <Check className="h-4 w-4" /> Delivered · OTP verified. Asante!
            </div>
          )}
        </div>
      )}

      {/* The map mounts as soon as a rider is attached, so a customer who left
          this page open does not need to reload to start tracking. */}
      {data.rider && ["ready", "on_the_way", "delivered"].includes(data.status) && (
        <OrderTracker orderId={data.id} token={token} />
      )}

      {/* items */}
      <div className="card mt-4 p-5">
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">
          {data.items.length} item{data.items.length > 1 ? "s" : ""} from {data.store.name}
        </p>
        <ul className="mt-2.5 divide-y divide-edge">
          {data.items.map((it, i) => (
            <li key={i} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <div className="min-w-0">
                <p className="truncate font-semibold">
                  {it.name} <span className="text-xs font-bold text-quiet">×{it.qty}</span>
                </p>
                {it.options && <p className="truncate text-[11px] text-quiet">{it.options}</p>}
              </div>
              <span className="price shrink-0 font-bold">{ksh(it.price * it.qty)}</span>
            </li>
          ))}
        </ul>
        <Link
          href={`/store/${data.store.slug}`}
          className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold transition hover:gap-2.5"
          style={{ color: "var(--km-primary)" }}
        >
          Shop {data.store.name} again <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </div>
  );
}
