"use client";

import { useState } from "react";
import { CheckCircle2, Clock, Loader2, Smartphone } from "lucide-react";
import { cn, ksh } from "@/lib/utils";

/* ==========================================================================
   Pay the vendor, then say so.

   The customer sends the money straight to the vendor's M-Pesa till, so the
   platform never sees it move. What the platform can do is record the claim
   and the confirmation code, so the vendor knows which payment to look for in
   their statement, and so there is a record if the two sides ever disagree.
   ========================================================================== */

export function PaymentClaim({
  orderId,
  token,
  amountDue,
  storeName,
  till,
  status,
  verification,
  code,
}: {
  orderId: number;
  token?: string;
  amountDue: number;
  storeName: string;
  till: string;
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
          KSh {ksh(amountDue)} paid to the till on file. Thank you.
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
        Send <strong className="text-body">KSh {ksh(amountDue)}</strong> to the M-Pesa till below (the goods
        go straight to the vendor; the delivery fee is paid to the rider in cash). Then enter the
        confirmation code from your phone so the vendor can match it.
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="rounded-(--radius-sm) border border-edge bg-surface px-3 py-2 font-mono text-sm font-extrabold">
          {till || "no till on file"}
        </span>
        <span className="price text-sm font-extrabold">{ksh(amountDue)}</span>
      </div>

      {verification === "claimed" || done ? (
        <p className="mt-3 flex items-center gap-2 rounded-(--radius-sm) bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
          <Clock className="h-4 w-4" />
          We have your claim{code ? ` (code ${code})` : ""}. The vendor is checking their M-Pesa
          statement and will confirm.
        </p>
      ) : (
        <div className="mt-3">
          <label className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">
            M-Pesa confirmation code
          </label>
          <div className="mt-1.5 flex gap-2">
            <input
              value={entry}
              onChange={(e) => setEntry(e.target.value)}
              placeholder="e.g. QGH7X2K9LM"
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
        The code is a cross-check for the vendor, not proof on its own — they confirm from their own
        statement.
      </p>
    </div>
  );
}
