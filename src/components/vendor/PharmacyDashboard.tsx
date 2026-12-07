"use client";

import { useState } from "react";
import {
  Stethoscope,
  FileText,
  Pill,
  Bell,
  SlidersHorizontal,
  CircleDollarSign,
  Plus,
  Check,
  X,
  Phone,
  ShieldCheck,
  ClipboardCheck,
} from "lucide-react";
import { cn, ksh, timeAgo } from "@/lib/utils";
import { Button, Card, EmptyState, Field, Toast, inputCls } from "@/components/ui";
import { VendorShell, StatusPill, OrderItems, NewOrderAlert } from "./VendorShell";
import { StoreSettings } from "./StoreSettings";
import type { VData, VConsult, VOrder, Act } from "./shared";
import { isActive, useVendorData } from "./shared";

/* ==========================================================================
   PHARMACY DASHBOARD — the chemist's side of the consult-first model.

   The pharmacist's job is not to push stock. It is to read a request, decide
   what is safe, and dispense it. So the home tab is the consult queue, and
   the OTC shelf is a supporting tab, not the centre of gravity.
   ========================================================================== */

type Vendor = ReturnType<typeof useVendorData>;

export function PharmacyDashboard({ vendor }: { vendor: Vendor }) {
  const { data, err, act, sound, setSound, placed, showAlert, ack } = vendor;
  const [tab, setTab] = useState("consults");

  const d = data!;
  const pending = d.consultations.filter((c) => c.status === "pending");
  const reviewed = d.consultations.filter((c) => c.status !== "pending");
  const toPack = d.orders.filter((o) => isActive(o.status));

  const tabs = [
    { key: "consults", label: "Consults", icon: <Stethoscope className="h-4 w-4" />, badge: pending.length },
    { key: "shelf", label: "Shelf", icon: <Pill className="h-4 w-4" /> },
    { key: "orders", label: "Dispensing", icon: <ClipboardCheck className="h-4 w-4" />, badge: toPack.length },
    { key: "settings", label: "Settings", icon: <SlidersHorizontal className="h-4 w-4" /> },
  ];

  return (
    <VendorShell
      data={d}
      err={err}
      tabs={tabs}
      tab={tab}
      setTab={setTab}
      sound={sound}
      setSound={setSound}
      blurb="Read every request before anything is dispensed. Nothing leaves the shelf without your sign-off."
      stats={[
        { icon: <Stethoscope className="h-4 w-4" />, label: "Waiting on you", value: String(pending.length), hot: pending.length > 0 },
        { icon: <CircleDollarSign className="h-4 w-4" />, label: "Today's sales", value: ksh(d.today.revenue) },
        { icon: <Pill className="h-4 w-4" />, label: "Shelf items", value: String(d.products.length) },
        { icon: <ClipboardCheck className="h-4 w-4" />, label: "To dispense", value: String(toPack.length) },
      ]}
      alert={
        placed && showAlert ? (
          <NewOrderAlert
            order={placed}
            acceptLabel="Accept"
            onAccept={async () => {
              const ok = await act("accept", { orderId: placed.id });
              if (ok) ack();
            }}
            onReject={async () => {
              await act("reject", { orderId: placed.id });
            }}
            onMarkPaid={async () => {
              await act("markPaid", { orderId: placed.id });
            }}
            onLater={ack}
          />
        ) : undefined
      }
    >
      {tab === "consults" && <ConsultsTab data={d} act={act} />}
      {tab === "shelf" && <ShelfTab data={d} act={act} />}
      {tab === "orders" && <DispenseTab data={d} act={act} />}
      {tab === "settings" && <StoreSettings store={d.store} storeSlug={d.store.slug} act={act} />}
    </VendorShell>
  );
}

/* ---------------- consult queue ---------------- */

function ConsultsTab({ data, act }: { data: VData; act: Act }) {
  const [open, setOpen] = useState<number | null>(null);
  const pending = data.consultations.filter((c) => c.status === "pending");
  const done = data.consultations.filter((c) => c.status !== "pending");

  return (
    <>
      {pending.length === 0 && data.consultations.length === 0 && (
        <EmptyState
          icon={<Stethoscope className="h-6 w-6" />}
          title="No consultations yet"
          sub="Requests from the storefront land here. Each one needs your review before anything is dispensed."
        />
      )}

      {pending.map((c) => (
        <ConsultCard key={c.id} c={c} data={data} act={act} expanded={open === c.id} onToggle={() => setOpen(open === c.id ? null : c.id)} />
      ))}

      {done.length > 0 && (
        <>
          <p className="pt-3 text-[11px] font-extrabold uppercase tracking-wider text-quiet">Reviewed</p>
          {done.map((c) => (
            <ConsultCard key={c.id} c={c} data={data} act={act} expanded={open === c.id} onToggle={() => setOpen(open === c.id ? null : c.id)} />
          ))}
        </>
      )}
    </>
  );
}

function ConsultCard({
  c,
  data,
  act,
  expanded,
  onToggle,
}: {
  c: VConsult;
  data: VData;
  act: Act;
  expanded: boolean;
  onToggle: () => void;
}) {
  const [note, setNote] = useState(c.note);
  const [picks, setPicks] = useState<Record<number, number>>({});
  const [busy, setBusy] = useState(false);

  const send = async (status: "approved" | "rejected") => {
    setBusy(true);
    const items = Object.entries(picks)
      .filter(([, q]) => q > 0)
      .map(([pid, qty]) => ({ productId: Number(pid), qty }));
    const ok = await act("consultReply", { consultationId: c.id, note, status, items });
    setBusy(false);
    return ok;
  };

  const dispense = async () => {
    setBusy(true);
    await act("consultDispense", { consultationId: c.id });
    setBusy(false);
  };

  const tone =
    c.status === "pending"
      ? "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
      : c.status === "approved"
        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
        : c.status === "dispensed"
          ? "bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300"
          : "bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300";

  return (
    <Card className="p-4">
      <button onClick={onToggle} className="flex w-full items-start justify-between gap-3 text-left">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="price font-display text-sm font-extrabold">{c.ref}</span>
            <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-extrabold", tone)}>
              {c.status === "pending" ? "Needs review" : c.status}
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-quiet">
              {c.kind === "prescription" ? <FileText className="h-3 w-3" /> : <Stethoscope className="h-3 w-3" />}
              {c.kind === "prescription" ? "Prescription" : "Consultation"}
            </span>
          </div>
          <p className="mt-1.5 text-sm font-semibold">
            {c.customerName} <span className="font-normal text-quiet">· {timeAgo(c.createdAt)}</span>
          </p>
          {c.symptoms && <p className="mt-1 line-clamp-2 text-xs text-quiet">{c.symptoms}</p>}
        </div>
        <span className="shrink-0 text-[11px] font-extrabold text-quiet">{expanded ? "Close" : "Open"}</span>
      </button>

      {expanded && (
        <div className="mt-3.5 space-y-3.5 border-t border-edge pt-3.5">
          <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-quiet">
            <a href={`tel:${c.customerPhone}`} className="tap inline-flex items-center gap-1.5 text-body">
              <Phone className="h-3.5 w-3.5" style={{ color: "var(--km-primary)" }} /> {c.customerPhone}
            </a>
            {c.hasImage && (
              <span className="inline-flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5" /> Script attached
              </span>
            )}
          </div>

          {c.hasImage && c.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.image} alt="Uploaded prescription" className="max-h-56 w-full rounded-(--radius-sm) object-contain" />
          )}

          {c.status === "pending" ? (
            <>
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">
                  What are you dispensing? (over-the-counter items only)
                </p>
                <div className="mt-2 space-y-1.5">
                  {data.products.map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-2 rounded-(--radius-sm) border border-edge px-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold">{p.name}</p>
                        <p className="price text-[11px] text-quiet">{ksh(p.price)} · {p.stock} in stock</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          onClick={() => setPicks((p2) => ({ ...p2, [p.id]: Math.max(0, (p2[p.id] ?? 0) - 1) }))}
                          className="tap flex h-6 w-6 items-center justify-center rounded-full bg-mist text-body/70"
                          aria-label={`Remove one ${p.name}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                        <span className="price w-4 text-center text-xs font-extrabold">{picks[p.id] ?? 0}</span>
                        <button
                          onClick={() => setPicks((p2) => ({ ...p2, [p.id]: Math.min(p.stock, (p2[p.id] ?? 0) + 1) }))}
                          className="tap flex h-6 w-6 items-center justify-center rounded-full text-white"
                          style={{ background: "var(--km-primary)" }}
                          aria-label={`Add one ${p.name}`}
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <Field label="Note for the customer">
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={2}
                  placeholder="e.g. Take one tablet twice a day for three days. Come back if the fever persists."
                  className={inputCls}
                />
              </Field>

              <div className="grid grid-cols-2 gap-2.5">
                <Button variant="outline" disabled={busy} onClick={() => send("rejected")} full>
                  Decline
                </Button>
                <Button disabled={busy || note.trim().length < 3} onClick={() => send("approved")} full>
                  <Check className="h-4 w-4" /> Approve & dispense
                </Button>
              </div>
            </>
          ) : (
            <>
              {c.note && (
                <p className="rounded-(--radius-sm) bg-mist/60 p-3 text-xs leading-relaxed">{c.note}</p>
              )}
              {c.items.length > 0 && (
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">Dispensed</p>
                  <div className="mt-1.5 space-y-1">
                    {c.items.map((it, i) => (
                      <p key={i} className="text-xs font-semibold">
                        <span className="text-quiet">{it.qty}x</span> {it.name}{" "}
                        <span className="price text-quiet">· {ksh(it.price * it.qty)}</span>
                      </p>
                    ))}
                  </div>
                </div>
              )}
              {c.status === "approved" && (
                <Button variant="accent" disabled={busy} onClick={dispense} full>
                  <ClipboardCheck className="h-4 w-4" /> Create delivery order
                </Button>
              )}
            </>
          )}
        </div>
      )}
    </Card>
  );
}

/* ---------------- OTC shelf ---------------- */

function ShelfTab({ data, act }: { data: VData; act: Act }) {
  const [q, setQ] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 1800);
  };
  const list = data.products.filter((p) => !q.trim() || p.name.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search the OTC shelf…"
          className={cn(inputCls, "mt-0 max-w-xs")}
        />
        <p className="text-xs text-quiet">
          Only over-the-counter items appear on the storefront. Prescription lines are dispensed case by case.
        </p>
      </div>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {list.map((p) => (
          <Card key={p.id} className="flex items-center gap-3 p-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-(--radius-sm) tint text-xs font-extrabold">
              {p.name.slice(0, 2).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{p.name}</p>
              <p className="text-[11px] text-quiet">
                {p.categoryName || "General"} · <span className="price font-bold">{ksh(p.price)}</span>
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                onClick={async () => {
                  const ok = await act("productStock", { productId: p.id, level: 0 });
                  if (ok) flash(`${p.name} sold out`);
                }}
                disabled={p.stock <= 0}
                className={cn(
                  "tap rounded-full px-2.5 py-1 text-[10px] font-extrabold transition",
                  p.stock <= 0 ? "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300" : "bg-mist text-body/70"
                )}
              >
                Sold out
              </button>
              {[10, 30, 60].map((n) => (
                <button
                  key={n}
                  onClick={async () => {
                    const ok = await act("productStock", { productId: p.id, level: n });
                    if (ok) flash(`${p.name} · ${n} in stock`);
                  }}
                  className={cn(
                    "tap rounded-full px-2.5 py-1 text-[10px] font-extrabold transition",
                    p.stock === n ? "bg-ink text-white" : "bg-mist text-body/70"
                  )}
                >
                  {n}
                </button>
              ))}
            </div>
          </Card>
        ))}
      </div>
      {toast && <Toast>{toast}</Toast>}
    </>
  );
}

/* ---------------- dispensing (orders the pharmacy owes) ---------------- */

function DispenseTab({ data, act }: { data: VData; act: Act }) {
  const active = data.orders.filter((o) => isActive(o.status));
  const past = data.orders.filter((o) => !isActive(o.status));

  return (
    <>
      {active.length === 0 && (
        <EmptyState
          icon={<ClipboardCheck className="h-6 w-6" />}
          title="Nothing to dispense"
          sub="Approved consultations turn into delivery orders here."
        />
      )}
      {active.map((o) => (
        <DispenseCard key={o.id} o={o} riders={data.riders} act={act} />
      ))}
      {past.length > 0 && (
        <>
          <p className="pt-3 text-[11px] font-extrabold uppercase tracking-wider text-quiet">Dispensed</p>
          {past.slice(0, 8).map((o) => (
            <div key={o.id} className="flex items-center justify-between gap-3 rounded-(--radius-md) border border-edge bg-surface/60 p-3.5 text-sm">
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

function DispenseCard({ o, riders, act }: { o: VOrder; riders: VData["riders"]; act: Act }) {
  const [riderId, setRiderId] = useState<number>(0);
  const [busy, setBusy] = useState(false);
  const run = async (a: string, p: Record<string, unknown> = {}) => {
    setBusy(true);
    await act(a, p);
    setBusy(false);
  };

  return (
    <Card className="anim-fade-up p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="price font-display text-sm font-extrabold">{o.orderNo}</span>
        <StatusPill order={o} />
      </div>
      <p className="mt-1.5 text-sm font-semibold">
        {o.customerName} <span className="font-normal text-quiet">· {o.customerPhone}</span>
      </p>
      {o.notes && (
        <p className="mt-2 rounded-(--radius-sm) bg-amber-50 p-2.5 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
          {o.notes}
        </p>
      )}
      <OrderItems order={o} />
      <p className="price mt-2.5 text-right font-display font-extrabold">{ksh(o.total)}</p>
      <div className="mt-3 space-y-2">
        {o.status === "accepted" && (
          <div className="flex flex-wrap items-center gap-2">
            {riders.length > 0 ? (
              <select
                value={riderId}
                onChange={(e) => setRiderId(Number(e.target.value))}
                className="rounded-full border border-edge bg-surface2 px-4 py-2.5 text-xs font-bold outline-none"
              >
                <option value={0}>Rider pool (unassigned)</option>
                {riders.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            ) : (
              <div className="flex-1 text-xs text-quiet">Pool dispatch</div>
            )}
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
              Rider picked up
            </Button>
          ) : (
            <p className="rounded-(--radius-sm) bg-mist/70 px-3 py-2 text-center text-[11px] font-bold text-quiet">
              Packed and waiting for a rider to claim it.
            </p>
          )
        )}
        {o.status === "on_the_way" && (
          <Button onClick={() => run("deliver", { orderId: o.id })} disabled={busy} variant="accent" full>
            <Check className="h-4 w-4" /> Mark delivered
          </Button>
        )}
      </div>
    </Card>
  );
}

/* ---------------- settings ---------------- */

function PharmacySettings({ data, act }: { data: VData; act: Act }) {
  const [form, setForm] = useState({
    tagline: data.store.tagline,
    deliveryFee: String(data.store.deliveryFee),
  });
  const [saved, setSaved] = useState(false);

  return (
    <>
      <Card className="p-4">
        <p className="flex items-center gap-1.5 text-sm font-extrabold">
          <ShieldCheck className="h-4 w-4" style={{ color: "var(--km-primary)" }} /> Licenced pharmacy
        </p>
        <p className="mt-1 text-xs leading-relaxed text-quiet">
          Your storefront shows the consult-first screen: a pharmacist conversation and a prescription
          upload come before any medicine. Keep your licence details up to date. We review them before your
          store goes live.
        </p>
      </Card>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await act("storeUpdate", {
            tagline: form.tagline,
            deliveryFee: Number(form.deliveryFee) || 0,
            minOrder: 0,
            prepMinutes: data.store.prepMinutes,
          });
          if (ok) {
            setSaved(true);
            setTimeout(() => setSaved(false), 2000);
          }
        }}
        className="card space-y-4 p-5"
      >
        <Field label="Pharmacy tagline">
          <input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} className={inputCls} />
        </Field>
        <Field label="Delivery fee">
          <input
            value={form.deliveryFee}
            onChange={(e) => setForm({ ...form, deliveryFee: e.target.value.replace(/\D/g, "") })}
            inputMode="numeric"
            className={cn(inputCls, "price")}
          />
        </Field>
        <Button type="submit" size="lg">
          {saved ? (
            <>
              <Check className="h-4 w-4" /> Saved
            </>
          ) : (
            "Save changes"
          )}
        </Button>
      </form>
    </>
  );
}
