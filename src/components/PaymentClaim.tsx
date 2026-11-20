"use client";

import { useState } from "react";
import { CheckCircle2, Clock, Loader2, Smartphone, Truck } from "lucide-react";
import { cn, ksh } from "@/lib/utils";

/* ==========================================================================
   Pay the vendor, then say so.

   The customer sends money straight to the vendor, so the platform never sees
   it move. This panel records the payment code for the vendor to cross-check.
   ========================================================================== */

export function PaymentClaim({
  orderId,
  token,
  amountDue,
  storeName,
  payTo,
  instructions,
  method,
  status,
  verification,
  code,
}: {
  orderId: number;
  token?: string;
  amountDue: number;
  storeName: string;
  payTo: string;
  instructions: string;
  method: string;
  status: string;
  verification: string;
  code: string | null;
}) {
  const [entry, setEntry] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (status === "paid") {
    return (
      <div className="rounded-(--radius-md) border border-emerald-300 bg-emerald-50 px-4 py-3 dark:border-emerald-500/30 dark:bg-emerald-500/10">
        <p className="flex items-center gap-2 text-sm font-extrabold text-emerald-800 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4" /> Payment received by {storeName}
        </p>
        <p className="mt-0.5 text-xs text-quiet">
          KSh {ksh(amountDue)} paid to the vendor on file. Thank you.
        </p>
      </div>
    );
  }

  if (method === "cash") {
    return (
      <div className="rounded-(--radius-md) border border-edge bg-surface2 p-4">
        <p className="flex items-center gap-2 text-sm font-extrabold">
          <Truck className="h-4 w-4" /> Pay on delivery
        </p>
        <p className="mt-1 text-xs text-quiet">
          Pay {storeName} or the rider KSh {ksh(amountDue)} when your order arrives. The vendor confirms receipt before
          the order moves on.
        </p>
      </div>
    );
  }

  const submit = async () => {
    if (entry.trim().length < 4) return;
    setBusy(true);
    setErr(null);
    const res = await fetch("/api/orders/payment-claim", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, code: entry.trim(), t: token }),
    });
    const json = await res.json();
    setBusy(false);
    if (!json.ok) {
      setErr(json.error ?? "Could not record your payment");
      return;
    }
    setDone(true);
    setEntry("");
  };

  return (
    <div className="rounded-(--radius-md) border border-edge bg-surface2 p-4">
      <p className="flex items-center gap-2 text-sm font-extrabold">
        <Smartphone className="h-4 w-4" /> Pay {storeName}
      </p>
      <p className="mt-1 text-xs text-quiet">
        Send <strong className="text-body">KSh {ksh(amountDue)}</strong> for your goods to this account. PataKaribu does
        not receive the payment.
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="price rounded-(--radius-sm) border border-edge bg-surface px-3 py-2 font-mono text-sm font-extrabold">
          {payTo || "Payment details not set"}
        </span>
      </div>
      {instructions && <p className="mt-2 text-[11px] leading-relaxed text-quiet">{instructions}</p>}

      {verification === "claimed" || done ? (
        <p className="mt-3 flex items-center gap-2 rounded-(--radius-sm) bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
          <Clock className="h-4 w-4" />
          We have your payment code{code ? ` (${code})` : ""}. The vendor is checking their records and will confirm.
        </p>
      ) : (
        <div className="mt-3">
          <label className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">
            Payment confirmation code
          </label>
          <div className="mt-1.5 flex gap-2">
            <input
              value={entry}
              onChange={(e) => setEntry(e.target.value.slice(0, 40))}
              placeholder="M-Pesa code or bank reference"
              className="flex-1 rounded-(--radius-sm) border border-edge bg-surface px-3 py-2 font-mono text-sm outline-none focus:border-(--km-primary)"
            />
            <button
              onClick={submit}
              disabled={busy || entry.trim().length < 4}
              className={cn(
                "tap inline-flex items-center gap-1.5 rounded-(--radius-sm) bg-ink px-4 py-2 text-xs font-extrabold text-white disabled:opacity-50"
              )}
            >
              {busy ? <Loader2 className="anim-spin h-3.5 w-3.5" /> : null}
              I have paid
            </button>
          </div>
          {err && <p className="mt-1.5 text-xs font-bold text-rose-600">{err}</p>}
        </div>
      )}

      <p className="mt-2 text-[10px] text-faint">
        If you already entered the code at checkout, the vendor can see it on their order card.
      </p>
    </div>
  );
}
