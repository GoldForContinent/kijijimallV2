"use client";

import { useState } from "react";
import {
  Bell,
  RotateCcw,
  CalendarClock,
  SlidersHorizontal,
  CircleDollarSign,
  Plus,
  Check,
  X,
  Pencil,
  Package,
  Truck,
} from "lucide-react";
import { cn, ksh, timeAgo } from "@/lib/utils";
import { Button, Card, EmptyState, Field, Toast, inputCls } from "@/components/ui";
import { VendorShell, StatusPill, OrderItems, NewOrderAlert } from "./VendorShell";
import type { VData, VOrder, VProduct, Act } from "./shared";
import { isActive, useVendorData } from "./shared";

type Vendor = ReturnType<typeof useVendorData>;

export function ReorderDashboard({ vendor }: { vendor: Vendor }) {
  const { data, err, act, sound, setSound, placed, showAlert, ack } = vendor;
  const [tab, setTab] = useState("queue");

  const d = data!;
  const toFulfil = d.orders.filter((o) => isActive(o.status));
  const scheduled = d.orders.filter((o) => o.status === "accepted" || o.status === "ready");
  const done = d.orders.filter((o) => o.status === "delivered");

  const tabs = [
    { key: "queue", label: "Queue", icon: <Bell className="h-4 w-4" />, badge: toFulfil.length },
    { key: "catalog", label: "Catalogue", icon: <Package className="h-4 w-4" /> },
    { key: "windows", label: "Delivery windows", icon: <CalendarClock className="h-4 w-4" /> },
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
      blurb="Built for refill trades like water, gas, charcoal, and milk. Keep stock ready and fulfil orders within your delivery windows."
      stats={[
        { icon: <Bell className="h-4 w-4" />, label: "To fulfil", value: String(toFulfil.length), hot: toFulfil.length > 0 },
        { icon: <CircleDollarSign className="h-4 w-4" />, label: "Today's sales", value: ksh(d.today.revenue) },
        { icon: <Truck className="h-4 w-4" />, label: "Out for delivery", value: String(scheduled.length) },
        { icon: <RotateCcw className="h-4 w-4" />, label: "Delivered today", value: String(done.length) },
      ]}
      alert={
        placed && showAlert ? (
          <NewOrderAlert
            order={placed}
            acceptLabel="Schedule delivery"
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
      {tab === "queue" && <QueueTab data={d} act={act} />}
      {tab === "catalog" && <CatalogTab data={d} act={act} />}
      {tab === "windows" && <WindowsTab data={d} act={act} />}
      {tab === "settings" && <ReorderSettingsTab data={d} act={act} />}
    </VendorShell>
  );
}

function QueueTab({ data, act }: { data: VData; act: Act }) {
  const active = data.orders.filter((o) => isActive(o.status));
  const past = data.orders.filter((o) => !isActive(o.status));

  return (
    <>
      {active.length === 0 && (
        <EmptyState
          icon={<RotateCcw className="h-6 w-6" />}
          title="No refill orders waiting"
          sub="New refill requests land here. Assign a rider and pick a delivery window."
        />
      )}
      {active.map((o) => (
        <QueueCard key={o.id} o={o} riders={data.riders} act={act} />
      ))}
      {past.length > 0 && (
        <>
          <p className="pt-3 text-[11px] font-extrabold uppercase tracking-wider text-quiet">Recent</p>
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

function QueueCard({ o, riders, act }: { o: VOrder; riders: VData["riders"]; act: Act }) {
  const [riderId, setRiderId] = useState<number>(0);
  const [otp, setOtp] = useState("");
  const [otpErr, setOtpErr] = useState(false);
  const [busy, setBusy] = useState(false);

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
        <span className="text-xs font-bold text-quiet">{o.paymentMethod === "mpesa" ? `M-Pesa ${o.paymentStatus === "paid" ? "paid ✓" : "pending"}` : "Pay on delivery"}</span>
        <span className="price font-display font-extrabold">{ksh(o.total)}</span>
      </div>
      <div className="mt-3.5 space-y-2">
        {o.status === "placed" && (
          <div className="grid grid-cols-2 gap-2.5">
            <Button onClick={() => run("reject", { orderId: o.id })} disabled={busy} variant="outline" full>
              Reject
            </Button>
            <Button onClick={() => run("accept", { orderId: o.id })} disabled={busy} full>
              Accept & schedule
            </Button>
          </div>
        )}
        {o.status === "accepted" && (
          <div className="flex flex-wrap items-center gap-2">
            {riders.length > 0 ? (
              <select
                value={riderId}
                onChange={(e) => setRiderId(Number(e.target.value))}
                className="rounded-full border border-edge bg-surface2 px-4 py-2.5 text-xs font-bold outline-none transition focus:border-(--km-primary)"
              >
                <option value={0}>Rider pool (unassigned)</option>
                {riders.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            ) : (
              <div className="flex-1 text-xs text-quiet">Rider can claim from pool</div>
            )}
            <Button
              onClick={() => run("ready", { orderId: o.id, ...(riders.length > 0 && riderId ? { riderId } : {}) })}
              disabled={busy}
              className="flex-1"
            >
              {riders.length > 0 ? "Load & dispatch" : "Mark ready"}
            </Button>
          </div>
        )}
        {o.status === "ready" && (
          o.riderId ? (
            <Button onClick={() => run("pickup", { orderId: o.id })} disabled={busy} variant="ink" full>
              Out for delivery
            </Button>
          ) : (
            <p className="rounded-(--radius-sm) bg-mist/70 px-3 py-2 text-center text-[11px] font-bold text-quiet">
              Ready and waiting for a rider to claim it.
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
            {otpErr && <p className="mt-1.5 text-xs font-bold text-rose-600 dark:text-rose-400">Code doesn&apos;t match. Ask the customer again.</p>}
          </div>
        )}
      </div>
    </Card>
  );
}

function CatalogTab({ data, act }: { data: VData; act: Act }) {
  const [q, setQ] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [editing, setEditing] = useState<VProduct | null>(null);
  const [adding, setAdding] = useState(false);
  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 1800);
  };
  const list = data.products.filter((p) => !q.trim() || p.name.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search refill items…" className={cn(inputCls, "mt-0 max-w-xs")} />
        <Button onClick={() => setAdding((v) => !v)} variant={adding ? "outline" : "primary"}>
          {adding ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {adding ? "Cancel" : "Add item"}
        </Button>
      </div>
      {adding && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const fd = new FormData(form);
            const ok = await act("productAdd", { name: fd.get("name"), price: fd.get("price"), categoryId: fd.get("cat") || null, stock: fd.get("stock") || 50 });
            if (ok) {
              form.reset();
              setAdding(false);
              flash("Item added");
            }
          }}
          className="rounded-(--radius-lg) border border-dashed border-line2 bg-surface p-4"
        >
          <p className="flex items-center gap-1.5 text-sm font-extrabold">
            <Plus className="h-4 w-4" /> New refill item
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            <input name="name" placeholder="Name" className={cn(inputCls, "col-span-2 mt-0 sm:col-span-2")} />
            <input name="price" placeholder="Price" inputMode="numeric" className={cn(inputCls, "price mt-0")} />
            <input name="stock" placeholder="Stock" inputMode="numeric" defaultValue="50" className={cn(inputCls, "price mt-0")} />
            <select name="cat" className={cn(inputCls, "mt-0")}>
              {data.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <Button type="submit" className="col-span-2 sm:col-span-1">
              Add
            </Button>
          </div>
        </form>
      )}
      <div className="grid gap-2.5 sm:grid-cols-2">
        {list.map((p) => (
          <Card key={p.id} className="flex items-center gap-3 p-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-(--radius-sm) tint text-xs font-extrabold">{p.name.slice(0, 2).toUpperCase()}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{p.name}</p>
              <p className="text-[11px] text-quiet">
                {p.categoryName || "General"} · <span className="price font-bold">{ksh(p.price)}</span> · {p.stock} in stock
              </p>
            </div>
            <button onClick={() => setEditing(p)} className="tap flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-mist text-body/70">
              <Pencil className="h-3.5 w-3.5" />
            </button>
          </Card>
        ))}
      </div>
      {editing && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/70 p-0 backdrop-blur-sm sm:items-center sm:p-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const fd = new FormData(form);
              const ok = await act("productUpdate", {
                productId: editing.id,
                name: fd.get("name"),
                price: fd.get("price"),
                stock: fd.get("stock"),
                categoryId: fd.get("cat") || null,
              });
              if (ok) {
                setEditing(null);
                flash("Item updated");
              }
            }}
            className="anim-fade-up w-full max-w-md rounded-t-(--radius-xl) bg-surface p-5 shadow-2xl sm:rounded-(--radius-xl)"
          >
            <div className="flex items-center justify-between">
              <p className="font-display text-base font-extrabold">Edit item</p>
              <button type="button" onClick={() => setEditing(null)} className="tap text-quiet">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-3.5">
              <Field label="Name">
                <input name="name" defaultValue={editing.name} className={inputCls} />
              </Field>
              <div className="grid grid-cols-3 gap-3">
                <Field label="Price">
                  <input name="price" defaultValue={editing.price} inputMode="numeric" className={cn(inputCls, "price")} />
                </Field>
                <Field label="Stock">
                  <input name="stock" defaultValue={editing.stock} inputMode="numeric" className={cn(inputCls, "price")} />
                </Field>
                <Field label="Category">
                  <select name="cat" defaultValue={editing.categoryId ?? ""} className={inputCls}>
                    <option value="">None</option>
                    {data.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            </div>
            <div className="mt-5 flex gap-2.5">
              <Button type="submit" full>
                <Check className="h-4 w-4" /> Save
              </Button>
            </div>
          </form>
        </div>
      )}
      {toast && <Toast>{toast}</Toast>}
    </>
  );
}

function WindowsTab({ data, act }: { data: VData; act: Act }) {
  const [windows, setWindows] = useState<string[]>(data.deliveryWindows);
  const [newW, setNewW] = useState("");
  const [saved, setSaved] = useState(false);

  const remove = (i: number) => setWindows((ws) => ws.filter((_, idx) => idx !== i));

  return (
    <Card className="p-4">
      <p className="flex items-center gap-1.5 text-sm font-extrabold">
        <CalendarClock className="h-4 w-4" /> Delivery windows
      </p>
      <p className="mt-1 text-xs text-quiet">
        Customers pick a window at checkout for refill orders. Changes save to your store.
      </p>
      <div className="mt-3 space-y-2">
        {windows.length === 0 && (
          <p className="rounded-(--radius-md) border border-dashed border-line2 p-3 text-center text-[11px] text-faint">
            No windows yet. Add at least one.
          </p>
        )}
        {windows.map((w, i) => (
          <div key={i} className="flex items-center justify-between gap-2 rounded-(--radius-md) border border-edge p-3">
            <span className="text-sm font-bold">{w}</span>
            <button onClick={() => remove(i)} className="tap text-quiet transition hover:text-rose-500" aria-label={`Remove ${w}`}>
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <input
          value={newW}
          onChange={(e) => setNewW(e.target.value)}
          placeholder="Add window (e.g. Afternoon 3-5pm)"
          className={cn(inputCls, "mt-0 flex-1")}
        />
        <Button
          onClick={() => {
            if (newW.trim().length >= 3) {
              setWindows((ws) => [...ws, newW.trim()]);
              setNewW("");
            }
          }}
          disabled={newW.trim().length < 3}
        >
          <Plus className="h-4 w-4" /> Add
        </Button>
      </div>
      <Button
        className="mt-4"
        disabled={windows.length === 0}
        onClick={async () => {
          const ok = await act("deliveryWindowsSave", { windows });
          if (ok) {
            setSaved(true);
            setTimeout(() => setSaved(false), 2000);
          }
        }}
      >
        {saved ? (
          <>
            <Check className="h-4 w-4" /> Saved
          </>
        ) : (
          "Save windows"
        )}
      </Button>
    </Card>
  );
}

function ReorderSettingsTab({ data, act }: { data: VData; act: Act }) {
  const [form, setForm] = useState({ tagline: data.store.tagline, deliveryFee: String(data.store.deliveryFee), minOrder: String(data.store.minOrder) });
  const [saved, setSaved] = useState(false);

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const ok = await act("storeUpdate", { tagline: form.tagline, deliveryFee: Number(form.deliveryFee) || 0, minOrder: Number(form.minOrder) || 0, prepMinutes: data.store.prepMinutes });
        if (ok) {
          setSaved(true);
          setTimeout(() => setSaved(false), 2000);
        }
      }}
      className="card space-y-4 p-5"
    >
      <Field label="Store tagline">
        <input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} className={inputCls} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Delivery fee">
          <input value={form.deliveryFee} onChange={(e) => setForm({ ...form, deliveryFee: e.target.value.replace(/\D/g, "") })} inputMode="numeric" className={cn(inputCls, "price")} />
        </Field>
        <Field label="Minimum order">
          <input value={form.minOrder} onChange={(e) => setForm({ ...form, minOrder: e.target.value.replace(/\D/g, "") })} inputMode="numeric" className={cn(inputCls, "price")} />
        </Field>
      </div>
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
  );
}
