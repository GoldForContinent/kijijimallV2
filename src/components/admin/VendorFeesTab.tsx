"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, CalendarDays, Check, FileSignature, X } from "lucide-react";
import { cn, ksh } from "@/lib/utils";
import { Badge, Button, Card, EmptyState, Notice, Skeleton } from "@/components/ui";

/* ==========================================================================
   Vendor fees and agreements.

   The daily ledger: what each vendor earned the platform that day, what they
   still owe, and whether they have signed the agreement that makes the debt
   enforceable. Every number comes from the ledger table, so the figure in the
   admin console is the same figure the vendor sees on their statement.
   ========================================================================== */

interface FeeRow {
  storeId: number;
  storeName: string;
  slug: string;
  ownerPhone: string | null;
  legalName: string | null;
  plan: string | null;
  orders: number;
  gross: number;
  fees: number;
  paid: number;
  balance: number;
  overdue: number;
  agreement: "signed" | "missing" | "draft";
  agreementVersion: string | null;
  agreementAcceptedAt: string | null;
}

interface LedgerResponse {
  day: string;
  rows: FeeRow[];
  totals: { fees: number; gross: number; balance: number; overdue: number; orders: number };
  versions: { id: number; version: string; title: string; isDraft: boolean; effectiveFrom: string }[];
}

interface Statement {
  store: {
    id: number;
    name: string;
    slug: string;
    phone: string;
    legalName: string | null;
    registrationNumber: string | null;
    feePhone: string | null;
    plan: string | null;
    markupPercent: number | null;
    commissionPercent: number | null;
  };
  lines: {
    id: number;
    orderId: number | null;
    amount: number;
    orderTotal: number;
    baseAmount: number;
    plan: string | null;
    kind: string;
    status: string;
    accruedOn: string;
    dueAt: string | null;
    paidAt: string | null;
    note: string | null;
  }[];
  payments: {
    id: number;
    amount: number;
    method: string;
    reference: string | null;
    note: string | null;
    receivedAt: string;
  }[];
  agreement: {
    id: number;
    acceptedAt: string;
    method: string;
    documentHash: string;
    version: string;
    title: string;
  } | null;
}

export function VendorFeesTab({
  act,
}: {
  act: (action: string, payload?: Record<string, unknown>, refreshAll?: boolean) => Promise<boolean>;
}) {
  const [day, setDay] = useState(() => new Date().toISOString().slice(0, 10));
  const [data, setData] = useState<LedgerResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [openStore, setOpenStore] = useState<number | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/fees?day=${day}`, { cache: "no-store" });
    const json = await res.json();
    if (!json.ok) {
      setErr(json.error ?? "Could not load the fee ledger");
      setLoading(false);
      return;
    }
    setData(json.data);
    setErr(null);
    setLoading(false);
  }, [day]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/admin/fees?day=${day}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (cancelled) return;
        if (!json.ok) {
          setErr(json.error ?? "Could not load the fee ledger");
          setLoading(false);
          return;
        }
        setData(json.data);
        setErr(null);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setErr("Could not load the fee ledger");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [day]);

  const totals = data?.totals;

  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label={`Fees on ${day}`} value={ksh(totals?.fees ?? 0)} />
        <Tile label="Sales that day" value={ksh(totals?.gross ?? 0)} sub={`${totals?.orders ?? 0} orders`} />
        <Tile
          label="Outstanding overall"
          value={ksh(totals?.balance ?? 0)}
          tone={(totals?.balance ?? 0) > 0 ? "text-amber-600" : undefined}
          sub="owed by vendors"
        />
        <Tile
          label="Past due"
          value={ksh(totals?.overdue ?? 0)}
          tone={(totals?.overdue ?? 0) > 0 ? "text-rose-600" : undefined}
          sub="past the 7-day terms"
        />
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-extrabold">Vendor fee ledger</h3>
            <p className="mt-0.5 text-xs text-quiet">
              What every vendor earned the platform, day by day. Fees accrue when a sale is delivered and
              paid, and are owed by the vendor under their agreement.
            </p>
          </div>
          <label className="flex items-center gap-2 rounded-full border border-edge bg-surface2 px-3.5 py-1.5">
            <CalendarDays className="h-4 w-4 text-faint" />
            <input
              type="date"
              value={day}
              onChange={(e) => {
                setLoading(true);
                setDay(e.target.value);
              }}
              className="bg-transparent text-xs font-bold outline-none"
              aria-label="Ledger day"
            />
          </label>
        </div>

        {err && (
          <Notice icon={<AlertTriangle className="h-4 w-4" />} className="mt-3">
            {err}
          </Notice>
        )}

        {data && data.versions.length > 0 && data.versions.every((v) => v.isDraft) && (
          <Notice icon={<FileSignature className="h-4 w-4" />} tone="warn" className="mt-3">
            The only agreement version on file is a draft, so no vendor can be asked to sign yet. Publish a
            reviewed version before the first acceptance.
          </Notice>
        )}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-edge">
                <th className="pb-2 text-left text-[10px] font-extrabold uppercase tracking-wider text-quiet">Vendor</th>
                <th className="pb-2 text-left text-[10px] font-extrabold uppercase tracking-wider text-quiet">Plan</th>
                <th className="pb-2 text-right text-[10px] font-extrabold uppercase tracking-wider text-quiet">Orders</th>
                <th className="pb-2 text-right text-[10px] font-extrabold uppercase tracking-wider text-quiet">Fees that day</th>
                <th className="pb-2 text-right text-[10px] font-extrabold uppercase tracking-wider text-quiet">Owes us</th>
                <th className="pb-2 text-right text-[10px] font-extrabold uppercase tracking-wider text-quiet">Past due</th>
                <th className="pb-2 text-left text-[10px] font-extrabold uppercase tracking-wider text-quiet">Agreement</th>
                <th className="pb-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-edge">
              {loading && (
                <tr>
                  <td colSpan={8} className="py-6">
                    <Skeleton className="h-8 w-full" />
                  </td>
                </tr>
              )}
              {!loading && (data?.rows.length ?? 0) === 0 && (
                <tr>
                  <td colSpan={8} className="h-28 flex items-center justify-center">
                    <EmptyState
                      className="my-0"
                      title="No fees accrued that day"
                      sub="Fees appear here when a sale is delivered and paid."
                    />
                  </td>
                </tr>
              )}
              {!loading &&
                data?.rows.map((r) => (
                  <tr key={r.storeId} className="hover:bg-mist/30">
                    <td className="py-2.5">
                      <button onClick={() => setOpenStore(r.storeId)} className="text-left hover:underline">
                        <span className="font-extrabold">{r.storeName}</span>
                        <span className="block text-[11px] text-quiet">{r.ownerPhone ?? "no phone on file"}</span>
                      </button>
                    </td>
                    <td className="py-2.5">
                      <Badge tone="neutral">{r.plan ?? "markup"}</Badge>
                    </td>
                    <td className="py-2.5 text-right font-bold">{r.orders}</td>
                    <td className="py-2.5 text-right font-bold">{ksh(r.fees)}</td>
                    <td className={cn("py-2.5 text-right font-bold", r.balance > 0 && "text-amber-700")}>
                      {ksh(r.balance)}
                    </td>
                    <td className={cn("py-2.5 text-right font-bold", r.overdue > 0 && "text-rose-600")}>
                      {ksh(r.overdue)}
                    </td>
                    <td className="py-2.5">
                      {r.agreement === "signed" ? (
                        <Badge tone="positive">signed</Badge>
                      ) : r.agreement === "draft" ? (
                        <Badge tone="warn">draft only</Badge>
                      ) : (
                        <Badge tone="danger">not signed</Badge>
                      )}
                    </td>
                    <td className="py-2.5 text-right">
                      <Button size="sm" variant="ghost" onClick={() => setOpenStore(r.storeId)}>
                        Statement
                      </Button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {!loading && (data?.rows.length ?? 0) > 0 && (
          <p className="mt-3 text-[10px] text-faint">
            A vendor with no agreement on file cannot be pursued for an unpaid fee, so keep the signature
            step before a store goes live.
          </p>
        )}
      </Card>

      {openStore !== null && (
        <FeeDrawer
          storeId={openStore}
          onClose={() => setOpenStore(null)}
          act={act}
          onChanged={load}
        />
      )}
    </>
  );
}

/* ---------------- one vendor's statement ---------------- */

function FeeDrawer({
  storeId,
  onClose,
  act,
  onChanged,
}: {
  storeId: number;
  onClose: () => void;
  act: (action: string, payload?: Record<string, unknown>, refreshAll?: boolean) => Promise<boolean>;
  onChanged: () => void;
}) {
  const [statement, setStatement] = useState<Statement | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [method, setMethod] = useState("mpesa");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/fees?storeId=${storeId}`, { cache: "no-store" });
    const json = await res.json();
    if (!json.ok) {
      setErr(json.error ?? "Could not load that statement");
      setLoading(false);
      return;
    }
    setStatement(json.data);
    setErr(null);
    setLoading(false);
  }, [storeId]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/admin/fees?storeId=${storeId}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (cancelled) return;
        if (!json.ok) {
          setErr(json.error ?? "Could not load that statement");
          setLoading(false);
          return;
        }
        setStatement(json.data);
        setErr(null);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setErr("Could not load that statement");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [storeId]);

  const outstanding = useMemo(() => {
    if (!statement) return 0;
    return statement.lines
      .filter((l) => l.status === "accrued" || l.status === "disputed")
      .reduce((a, l) => a + l.amount, 0);
  }, [statement]);

  const record = async () => {
    const value = Math.round(Number(amount));
    if (!Number.isFinite(value) || value <= 0) return;
    setBusy(true);
    const ok = await act(
      "vendorFeePayment",
      {
        storeId,
        amount: value,
        method,
        reference: reference.trim() || undefined,
        note: note.trim() || undefined,
      },
      false
    );
    setBusy(false);
    if (ok) {
      setAmount("");
      setReference("");
      setNote("");
      await load();
      onChanged();
    }
  };

  const adjust = async (lineId: number, action: "waive" | "dispute" | "reinstate") => {
    let reason = "";
    if (action !== "reinstate") {
      reason = window.prompt(
        action === "waive"
          ? "Reason for writing this fee off? (it stays on the record)"
          : "Why is this fee disputed?"
      ) ?? "";
      if (reason.trim().length < 3) return;
    }
    const ok = await act("vendorFeeAdjust", { storeId, id: lineId, op: action, reason: reason.trim() }, false);
    if (ok) {
      await load();
      onChanged();
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex justify-end">
      <button className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]" onClick={onClose} aria-label="Close" />
      <div className="relative z-10 h-full w-full max-w-2xl overflow-y-auto border-l border-edge bg-surface px-5 pb-10 pt-4 shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-surface pb-3">
          <div className="min-w-0">
            <p className="eyebrow">Vendor statement</p>
            <h3 className="font-display text-lg font-extrabold tracking-tight">
              {statement?.store.name ?? "Loading…"}
            </h3>
            {statement?.store.legalName && (
              <p className="text-xs text-quiet">
                {statement.store.legalName}
                {statement.store.registrationNumber
                  ? ` · Reg ${statement.store.registrationNumber}`
                  : ""}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="tap rounded-full border border-edge p-1.5 text-quiet hover:text-body"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {err && (
          <Notice icon={<AlertTriangle className="h-4 w-4" />} className="mb-3">
            {err}
          </Notice>
        )}
        {loading && !statement && <Skeleton className="h-40 w-full" />}

        {statement && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Tile label="Owes now" value={ksh(outstanding)} tone={outstanding > 0 ? "text-amber-700" : undefined} />
              <Tile
                label="Plan"
                value={statement.store.plan ?? "markup"}
                sub={
                  statement.store.plan === "commission" || statement.store.plan === "subscription"
                    ? `${statement.store.commissionPercent ?? 3}%`
                    : `${statement.store.markupPercent ?? 5}%`
                }
              />
              <Tile label="Till on file" value={statement.store.phone || "—"} />
              <Tile
                label="Agreement"
                value={statement.agreement ? "signed" : "not signed"}
                tone={statement.agreement ? undefined : "text-rose-600"}
              />
            </div>

            {statement.agreement && (
              <Card className="p-4">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">Agreement</p>
                <p className="mt-1 text-sm font-bold">{statement.agreement.title}</p>
                <p className="mt-0.5 text-xs text-quiet">
                  Version {statement.agreement.version} · accepted{" "}
                  {new Date(statement.agreement.acceptedAt).toLocaleString()} ·{" "}
                  {statement.agreement.method.replace("_", " ")} · hash{" "}
                  <span className="font-mono text-[10px]">{statement.agreement.documentHash.slice(0, 16)}…</span>
                </p>
              </Card>
            )}

            {/* record a payment */}
            <Card className="p-4">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">
                Record a fee payment
              </p>
              <p className="mt-1 text-xs text-quiet">
                Money the vendor sent to the platform. It is applied to their oldest unpaid fees first.
              </p>
              <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                <input
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  inputMode="numeric"
                  placeholder={`Amount (outstanding ${outstanding})`}
                  className="rounded-(--radius-sm) border border-edge bg-surface2 px-3 py-2 text-xs outline-none focus:border-(--km-primary)"
                />
                <input
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="M-Pesa reference"
                  className="rounded-(--radius-sm) border border-edge bg-surface2 px-3 py-2 text-xs outline-none focus:border-(--km-primary)"
                />
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                  className="rounded-(--radius-sm) border border-edge bg-surface2 px-3 py-2 text-xs font-bold outline-none"
                >
                  <option value="mpesa">M-Pesa</option>
                  <option value="cash">Cash</option>
                  <option value="bank">Bank</option>
                  <option value="offset">Offset</option>
                </select>
              </div>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Note (optional)"
                className="mt-2 w-full rounded-(--radius-sm) border border-edge bg-surface2 px-3 py-2 text-xs outline-none focus:border-(--km-primary)"
              />
              <Button size="sm" className="mt-2" disabled={busy} onClick={record}>
                <Check className="h-3.5 w-3.5" />
                Record payment
              </Button>
            </Card>

            {/* payments received */}
            {statement.payments.length > 0 && (
              <Card className="p-4">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">Payments received</p>
                <div className="mt-2 space-y-1">
                  {statement.payments.map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-quiet">
                        {new Date(p.receivedAt).toLocaleDateString()} · {p.method}
                        {p.reference ? ` · ${p.reference}` : ""}
                      </span>
                      <span className="font-bold">{ksh(p.amount)}</span>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* the lines */}
            <Card className="p-4">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">Fee lines</p>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-edge">
                      <th className="pb-1.5 text-left text-[10px] font-extrabold uppercase text-quiet">Accrued</th>
                      <th className="pb-1.5 text-left text-[10px] font-extrabold uppercase text-quiet">Order</th>
                      <th className="pb-1.5 text-right text-[10px] font-extrabold uppercase text-quiet">Fee</th>
                      <th className="pb-1.5 text-left text-[10px] font-extrabold uppercase text-quiet">Status</th>
                      <th className="pb-1.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-edge">
                    {statement.lines.map((l) => (
                      <tr key={l.id}>
                        <td className="py-2 text-quiet">{l.accruedOn}</td>
                        <td className="py-2 text-quiet">#{l.orderId ?? "—"}</td>
                        <td className="py-2 text-right font-bold">{ksh(l.amount)}</td>
                        <td className="py-2">
                          <Badge
                            tone={
                              l.status === "settled"
                                ? "positive"
                                : l.status === "waived"
                                  ? "neutral"
                                  : l.status === "disputed"
                                    ? "warn"
                                    : "brand"
                            }
                          >
                            {l.status}
                          </Badge>
                        </td>
                        <td className="py-2 text-right">
                          {l.status === "accrued" ? (
                            <span className="flex justify-end gap-1">
                              <button
                                onClick={() => adjust(l.id, "dispute")}
                                className="tap rounded-full border border-edge px-2 py-0.5 text-[10px] font-bold text-quiet hover:text-body"
                              >
                                Dispute
                              </button>
                              <button
                                onClick={() => adjust(l.id, "waive")}
                                className="tap rounded-full border border-edge px-2 py-0.5 text-[10px] font-bold text-quiet hover:text-body"
                              >
                                Waive
                              </button>
                            </span>
                          ) : l.status === "waived" || l.status === "disputed" ? (
                            <button
                              onClick={() => adjust(l.id, "reinstate")}
                              className="tap rounded-full border border-edge px-2 py-0.5 text-[10px] font-bold text-quiet hover:text-body"
                            >
                              Reinstate
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                    {statement.lines.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-quiet">
                          No fees recorded for this store yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}

function Tile({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: string;
}) {
  return (
    <Card className="p-3">
      <p className={cn("price font-display text-xl font-extrabold leading-none", tone)}>{value}</p>
      <p className="mt-1 text-[10px] font-extrabold uppercase tracking-wider text-quiet">{label}</p>
      {sub && <p className="mt-0.5 text-[10px] text-faint">{sub}</p>}
    </Card>
  );
}
