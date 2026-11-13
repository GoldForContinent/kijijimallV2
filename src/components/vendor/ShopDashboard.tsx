"use client";

import { useState } from "react";
import {
  Bell,
  Package,
  Flame,
  SlidersHorizontal,
  CircleDollarSign,
  Plus,
  Search,
  Check,
  X,
  Pencil,
  Tag,
  LayoutGrid,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import { cn, ksh, hoursLeft, timeAgo } from "@/lib/utils";
import { Button, Card, EmptyState, Field, Toast, inputCls } from "@/components/ui";
import { VendorShell, StatusPill, OrderItems, NewOrderAlert } from "./VendorShell";
import { StoreSettings } from "./StoreSettings";
import type { VData, VOrder, VProduct, Act } from "./shared";
import { isActive } from "./shared";
import { useVendorData } from "./shared";

/* ==========================================================================
   SHOP DASHBOARD — minimarts, dukas, bakeries, butchers, hardware, pharmacy.

   The mental model is a *shelf*. Work is: keep stock counts true, keep prices
   right, fill orders fast. So the home tab is an inventory grid you can edit
   in place, and orders are a packing queue.
   ========================================================================== */

type Vendor = ReturnType<typeof useVendorData>;

export function ShopDashboard({ vendor }: { vendor: Vendor }) {
  const { data, err, act, sound, setSound, placed, showAlert, ack } = vendor;
  const [tab, setTab] = useState("pack");

  const d = data!;
  const toPack = d.orders.filter((o) => isActive(o.status));
  const lowStock = d.products.filter((p) => p.stock > 0 && p.stock <= 5);
  const outOfStock = d.products.filter((p) => p.stock <= 0);

  const tabs = [
    { key: "pack", label: "To pack", icon: <Bell className="h-4 w-4" />, badge: toPack.length },
    { key: "shelf", label: "Shelf", icon: <Package className="h-4 w-4" /> },
    { key: "prices", label: "Bulk prices", icon: <Tag className="h-4 w-4" /> },
    { key: "shelves", label: "Sections", icon: <LayoutGrid className="h-4 w-4" /> },
    { key: "deals", label: "Deals", icon: <Flame className="h-4 w-4" /> },
    { key: "settlements", label: "Fees & statement", icon: <CircleDollarSign className="h-4 w-4" />, badge: data?.feeBalance?.balance ? data.feeBalance.balance : 0 },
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
      blurb="Scan the shelf, keep counts honest, and pack orders as they land."
      stats={[
        { icon: <Bell className="h-4 w-4" />, label: "Orders to pack", value: String(toPack.length), hot: toPack.length > 0 },
        { icon: <CircleDollarSign className="h-4 w-4" />, label: "Today's sales", value: ksh(d.today.revenue) },
        { icon: <Package className="h-4 w-4" />, label: "Items sold today", value: String(d.today.unitsSold) },
        {
          icon: <Tag className="h-4 w-4" />,
          label: "Needs restocking",
          value: String(lowStock.length + outOfStock.length),
          hot: outOfStock.length > 0,
        },
      ]}
      alert={
        placed && showAlert ? (
          <NewOrderAlert
            order={placed}
            onAccept={async () => {
              const ok = await act("accept", { orderId: placed.id });
              if (ok) ack();
            }}
            onReject={async () => {
              await act("reject", { orderId: placed.id });
            }}
            onLater={ack}
          />
        ) : undefined
      }
    >
      {tab === "pack" && (
        <PackQueue data={d} act={act} />
      )}
      {tab === "shelf" && <ShelfTab data={d} act={act} />}
      {tab === "prices" && <BulkPricesTab data={d} act={act} />}
      {tab === "shelves" && <SectionsTab data={d} act={act} />}
      {tab === "deals" && <DealsTab data={d} act={act} />}
      {tab === "settlements" && <SettlementsTab data={d} />}
      {tab === "settings" && <StoreSettings storeId={d.store.id} storeSlug={d.store.slug} />}
    </VendorShell>
  );
}

/* ---------------- to pack ---------------- */

function PackQueue({ data, act }: { data: VData; act: Act }) {
  const active = data.orders.filter((o) => isActive(o.status));
  const past = data.orders.filter((o) => !isActive(o.status));

  return (
    <>
      {active.length === 0 && (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="Nothing waiting to be packed"
          sub="New orders land here with a ping — keep this tab open during trading hours."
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
  const [riderId, setRiderId] = useState<number>(riders[0]?.id ?? 0);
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
        <span className="text-xs font-bold text-quiet">
          {o.paymentMethod === "mpesa"
            ? `M-Pesa ${o.paymentStatus === "paid" ? "paid ✓" : "pending"}`
            : "Pay on delivery"}
        </span>
        <span className="price font-display font-extrabold">{ksh(o.total)}</span>
      </div>

      {o.paymentStatus !== "paid" && o.status !== "cancelled" && o.status !== "rejected" && (
        <Button
          onClick={() => run("markPaid", { orderId: o.id })}
          disabled={busy}
          variant="outline"
          full
          className="mt-2.5"
        >
          <Check className="h-4 w-4" /> Mark paid — M-Pesa / cash received
        </Button>
      )}

      <div className="mt-3.5 space-y-2">
        {o.status === "placed" && (
          <div className="grid grid-cols-2 gap-2.5">
            <Button onClick={() => run("reject", { orderId: o.id })} disabled={busy} variant="outline" full>
              Reject
            </Button>
            <Button onClick={() => run("accept", { orderId: o.id })} disabled={busy} full>
              Accept order
            </Button>
          </div>
        )}

        {o.status === "accepted" && (
          <div className="flex flex-wrap items-center gap-2">
            {riders.length > 0 && <RiderSelect riders={riders} value={riderId} onChange={setRiderId} />}
            <Button
              onClick={() => run("ready", { orderId: o.id, ...(riders.length > 0 && riderId ? { riderId } : {}) })}
              disabled={busy}
              className="flex-1"
            >
              {riders.length > 0 ? "Packed · hand to rider" : "Packed · ready"}
            </Button>
          </div>
        )}

        {o.status === "ready" && (
          <Button onClick={() => run("pickup", { orderId: o.id })} disabled={busy} variant="ink" full>
            Rider picked up · on the way
          </Button>
        )}

        {o.status === "on_the_way" && (
          <div>
            <div className="flex gap-2.5">
              <input
                value={otp}
                onChange={(e) => {
                  setOtp(e.target.value.replace(/\D/g, "").slice(0, 4));
                  setOtpErr(false);
                }}
                inputMode="numeric"
                placeholder="4-digit delivery code"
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
                disabled={busy || otp.length !== 4}
                size="lg"
              >
                <Check className="h-4 w-4" /> Delivered
              </Button>
            </div>
            {otpErr && (
              <p className="mt-1.5 text-xs font-bold text-rose-600 dark:text-rose-400">
                Code doesn&apos;t match — ask the customer again.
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
      {riders.map((r) => (
        <option key={r.id} value={r.id}>
          {r.name}
        </option>
      ))}
    </select>
  );
}

/* ---------------- shelf (inventory grid) ---------------- */

function ShelfTab({ data, act }: { data: VData; act: Act }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<number | "all">("all");
  const [toast, setToast] = useState<string | null>(null);
  const [editing, setEditing] = useState<VProduct | null>(null);
  const [adding, setAdding] = useState(false);

  const list = data.products.filter(
    (p) =>
      (cat === "all" || p.categoryId === cat) &&
      (!q.trim() || p.name.toLowerCase().includes(q.trim().toLowerCase()))
  );

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1800);
  };

  const setStock = async (p: VProduct, level: number) => {
    const ok = await act("productStock", { productId: p.id, level });
    if (ok) flash(level === 0 ? `${p.name} marked sold out` : `${p.name} · ${level} in stock`);
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search your shelf…"
            className={cn(inputCls, "mt-0 pl-11")}
          />
        </div>
        <Button onClick={() => setAdding((v) => !v)} variant={adding ? "outline" : "primary"}>
          {adding ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {adding ? "Cancel" : "Add item"}
        </Button>
      </div>

      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pt-1">
        <button
          onClick={() => setCat("all")}
          className={cn(
            "tap shrink-0 rounded-full border px-3.5 py-1.5 text-[11px] font-extrabold transition",
            cat === "all" ? "border-transparent bg-ink text-white" : "border-edge text-body/70"
          )}
        >
          All {data.products.length}
        </button>
        {data.categories.map((c) => {
          const n = data.products.filter((p) => p.categoryId === c.id).length;
          return (
            <button
              key={c.id}
              onClick={() => setCat(c.id)}
              className={cn(
                "tap shrink-0 rounded-full border px-3.5 py-1.5 text-[11px] font-extrabold transition",
                cat === c.id ? "border-transparent bg-ink text-white" : "border-edge text-body/70"
              )}
            >
              {c.name} {n}
            </button>
          );
        })}
      </div>

      {adding && <AddItemForm data={data} act={act} onDone={() => { setAdding(false); flash("Item added"); }} />}

      {list.length === 0 && (
        <EmptyState
          icon={<Package className="h-6 w-6" />}
          title="Nothing on this shelf yet"
          sub="Add your first item — name, price and the shelf it belongs to."
        />
      )}

      <div className="grid gap-2.5 sm:grid-cols-2">
        {list.map((p) => (
          <Card key={p.id} className="flex items-center gap-3 p-3">
            <span
              className={cn(
                "flex h-11 w-11 shrink-0 items-center justify-center rounded-(--radius-sm) text-xs font-extrabold",
                p.stock > 5 ? "tint" : p.stock > 0 ? "tint-accent" : "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
              )}
            >
              {p.name.slice(0, 2).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{p.name}</p>
              <p className="text-[11px] text-quiet">
                {p.categoryName || "General"} ·{" "}
                <span className="price font-bold">{ksh(p.price)}</span>
              </p>
              <div className="mt-1.5 flex items-center gap-1.5">
                <button
                  onClick={() => setStock(p, 0)}
                  disabled={p.stock <= 0}
                  className={cn(
                    "tap rounded-full px-2.5 py-1 text-[10px] font-extrabold transition",
                    p.stock <= 0 ? "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300" : "bg-mist text-body/70"
                  )}
                >
                  Sold out
                </button>
                {[5, 20, 50].map((n) => (
                  <button
                    key={n}
                    onClick={() => setStock(p, n)}
                    className={cn(
                      "tap rounded-full px-2.5 py-1 text-[10px] font-extrabold transition",
                      p.stock === n
                        ? "bg-ink text-white"
                        : "bg-mist text-body/70 hover:bg-mist/70"
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={() => setEditing(p)}
              className="tap flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-mist text-body/70 transition hover:bg-mist/70"
              aria-label={`Edit ${p.name}`}
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          </Card>
        ))}
      </div>

      {editing && (
        <EditItemForm
          p={editing}
          data={data}
          act={act}
          onClose={() => setEditing(null)}
          onDone={() => {
            setEditing(null);
            flash("Item updated");
          }}
        />
      )}

      {toast && <Toast>{toast}</Toast>}
    </>
  );
}

function AddItemForm({
  data,
  act,
  onDone,
}: {
  data: VData;
  act: Act;
  onDone: () => void;
}) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [cat, setCat] = useState<number>(data.categories[0]?.id ?? 0);
  const [stock, setStock] = useState("20");
  const [busy, setBusy] = useState(false);

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const ok = await act("productAdd", {
          name,
          price: Number(price),
          categoryId: cat || null,
          stock: Number(stock) || 10,
        });
        setBusy(false);
        if (ok) {
          setName("");
          setPrice("");
          setStock("20");
          onDone();
        }
      }}
      className="rounded-(--radius-lg) border border-dashed border-line2 bg-surface p-4"
    >
      <p className="flex items-center gap-1.5 text-sm font-extrabold">
        <Plus className="h-4 w-4" /> New item
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name"
          className={cn(inputCls, "col-span-2 mt-0")}
        />
        <input
          value={price}
          onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))}
          inputMode="numeric"
          placeholder="Price"
          className={cn(inputCls, "price mt-0")}
        />
        <input
          value={stock}
          onChange={(e) => setStock(e.target.value.replace(/\D/g, ""))}
          inputMode="numeric"
          placeholder="Stock"
          className={cn(inputCls, "price mt-0")}
        />
        <select value={cat} onChange={(e) => setCat(Number(e.target.value))} className={cn(inputCls, "col-span-2 mt-0 sm:col-span-3")}>
          {data.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <Button type="submit" disabled={busy || name.trim().length < 2 || !price} full>
          Add
        </Button>
      </div>
    </form>
  );
}

function EditItemForm({
  p,
  data,
  act,
  onClose,
  onDone,
}: {
  p: VProduct;
  data: VData;
  act: Act;
  onClose: () => void;
  onDone: () => void;
}) {
  const [name, setName] = useState(p.name);
  const [desc, setDesc] = useState(p.description ?? "");
  const [price, setPrice] = useState(String(p.price));
  const [stock, setStock] = useState(String(p.stock));
  const [cat, setCat] = useState<number | 0>(p.categoryId ?? 0);
  const [busy, setBusy] = useState(false);

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/70 p-0 backdrop-blur-sm sm:items-center sm:p-5">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const ok = await act("productUpdate", {
            productId: p.id,
            name,
            description: desc,
            price: Number(price),
            stock: Number(stock),
            categoryId: cat || null,
          });
          setBusy(false);
          if (ok) onDone();
        }}
        className="anim-fade-up w-full max-w-lg rounded-t-(--radius-xl) bg-surface p-5 shadow-2xl sm:rounded-(--radius-xl)"
      >
        <div className="flex items-center justify-between">
          <p className="font-display text-base font-extrabold">Edit item</p>
          <button type="button" onClick={onClose} className="tap text-quiet transition hover:text-body">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="mt-4 space-y-3.5">
          <Field label="Name">
            <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Description">
            <textarea
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              rows={2}
              className={inputCls}
              placeholder="Optional note shown on the product card"
            />
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Price">
              <input
                value={price}
                onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))}
                inputMode="numeric"
                className={cn(inputCls, "price")}
              />
            </Field>
            <Field label="Stock">
              <input
                value={stock}
                onChange={(e) => setStock(e.target.value.replace(/\D/g, ""))}
                inputMode="numeric"
                className={cn(inputCls, "price")}
              />
            </Field>
            <Field label="Shelf">
              <select value={cat} onChange={(e) => setCat(Number(e.target.value))} className={inputCls}>
                <option value={0}>None</option>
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
          <Button type="submit" disabled={busy} full>
            <Check className="h-4 w-4" /> Save changes
          </Button>
        </div>
      </form>
    </div>
  );
}

/* ---------------- bulk prices ---------------- */

function BulkPricesTab({ data, act }: { data: VData; act: Act }) {
  const [edits, setEdits] = useState<Record<number, string>>({});
  const [bump, setBump] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 1900);
  };

  const dirty = Object.entries(edits).filter(([id, v]) => {
    const p = data.products.find((x) => x.id === Number(id));
    return p && v !== "" && Number(v) > 0 && Number(v) !== p.price;
  });

  const applyBump = () => {
    const pct = Number(bump);
    if (!Number.isFinite(pct) || pct === 0) return;
    const next: Record<number, string> = { ...edits };
    for (const p of data.products) {
      next[p.id] = String(Math.max(1, Math.round(p.price * (1 + pct / 100))));
    }
    setEdits(next);
    flash(`Previewed ${pct > 0 ? "+" : ""}${pct}% across all items`);
  };

  const save = async () => {
    setBusy(true);
    const payload = dirty.map(([id, v]) => ({ productId: Number(id), price: Number(v) }));
    const ok = await act("productPriceBulk", { edits: payload });
    setBusy(false);
    if (ok) {
      setEdits({});
      flash(`Saved ${payload.length} price ${payload.length === 1 ? "change" : "changes"}`);
    }
  };

  return (
    <>
      <div className="rounded-(--radius-lg) border border-edge bg-surface p-4">
        <p className="flex items-center gap-1.5 text-sm font-extrabold">
          <Tag className="h-4 w-4" /> Adjust everything at once
        </p>
        <p className="mt-1 text-xs text-quiet">
          A quick percentage nudge for supplier price changes — preview it, then save only what you want.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {[-10, -5, 5, 10].map((pct) => (
            <button
              key={pct}
              type="button"
              onClick={() => {
                setBump(String(pct));
                setEdits((prev) => {
                  const next: Record<number, string> = { ...prev };
                  for (const p of data.products) {
                    next[p.id] = String(Math.max(1, Math.round(p.price * (1 + pct / 100))));
                  }
                  return next;
                });
                flash(`Previewed ${pct > 0 ? "+" : ""}${pct}% across all items`);
              }}
              className="tap rounded-full border border-edge px-3.5 py-1.5 text-xs font-extrabold transition hover:border-(--km-primary)/40"
            >
              {pct > 0 ? `+${pct}%` : `${pct}%`}
            </button>
          ))}
          <div className="flex items-center gap-1.5">
            <input
              value={bump}
              onChange={(e) => setBump(e.target.value.replace(/[^\d-]/g, ""))}
              placeholder="%"
              inputMode="numeric"
              className={cn(inputCls, "mt-0 w-16 text-center")}
            />
            <Button onClick={applyBump} variant="outline" size="sm">
              Apply
            </Button>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-(--radius-lg) border border-edge bg-surface">
        <div className="flex items-center justify-between border-b border-edge px-4 py-2.5 text-[10px] font-extrabold uppercase tracking-wider text-quiet">
          <span>Item</span>
          <span>Current → New</span>
        </div>
        <div className="max-h-[26rem] overflow-y-auto">
          {data.products.map((p) => {
            const v = edits[p.id];
            const changed = v !== undefined && v !== "" && Number(v) !== p.price;
            return (
              <div key={p.id} className="flex items-center justify-between gap-3 border-b border-edge/60 px-4 py-2.5 last:border-0">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{p.name}</p>
                  <p className="text-[11px] text-quiet">{p.categoryName || "General"}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={cn("price text-xs font-bold", changed && "text-quiet line-through")}>
                    {ksh(p.price)}
                  </span>
                  <input
                    value={v ?? ""}
                    onChange={(e) =>
                      setEdits((prev) => ({ ...prev, [p.id]: e.target.value.replace(/\D/g, "") }))
                    }
                    placeholder={String(p.price)}
                    inputMode="numeric"
                    className={cn(
                      inputCls,
                      "price mt-0 w-20 py-1.5 text-right text-xs",
                      changed && "border-(--km-accent) bg-(--km-accent)/5"
                    )}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="sticky bottom-4 z-10">
        <div className="flex items-center justify-between gap-3 rounded-full bg-ink px-5 py-3 text-white shadow-xl">
          <span className="text-xs font-bold">
            {dirty.length === 0 ? "No changes yet" : `${dirty.length} price ${dirty.length === 1 ? "change" : "changes"} ready`}
          </span>
          <button
            onClick={save}
            disabled={busy || dirty.length === 0}
            className="tap rounded-full px-4 py-2 text-xs font-extrabold text-white transition disabled:opacity-40"
            style={{ background: "var(--km-accent)" }}
          >
            Save all
          </button>
        </div>
      </div>

      {toast && <Toast>{toast}</Toast>}
    </>
  );
}

/* ---------------- sections (shelves) ---------------- */

function SectionsTab({ data, act }: { data: VData; act: Act }) {
  const [name, setName] = useState("");
  const [renaming, setRenaming] = useState<number | null>(null);
  const [draft, setDraft] = useState("");

  return (
    <Card className="p-4">
      <p className="flex items-center gap-1.5 text-sm font-extrabold">
        <LayoutGrid className="h-4 w-4" /> Shop sections
      </p>
      <p className="mt-1 text-xs text-quiet">
        The aisles customers scroll through — Groceries, Drinks, Household. Items sit under a section, and
        the order here is the order on your storefront.
      </p>

      <div className="mt-3 space-y-2">
        {data.categories.length === 0 && (
          <p className="rounded-(--radius-md) border border-dashed border-line2 p-3 text-center text-[11px] text-faint">
            No sections yet — add your first aisle.
          </p>
        )}
        {data.categories.map((c, i) => {
          const n = data.products.filter((p) => p.categoryId === c.id).length;
          return (
            <div key={c.id} className="flex items-center gap-2 rounded-(--radius-md) border border-edge p-3">
              {renaming === c.id ? (
                <>
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    className={cn(inputCls, "mt-0 flex-1 py-1.5 text-sm")}
                    autoFocus
                  />
                  <Button
                    size="sm"
                    onClick={async () => {
                      const ok = await act("categoryRename", { categoryId: c.id, name: draft });
                      if (ok) setRenaming(null);
                    }}
                  >
                    Save
                  </Button>
                  <button onClick={() => setRenaming(null)} className="tap text-quiet">
                    <X className="h-4 w-4" />
                  </button>
                </>
              ) : (
                <>
                  <span className="flex-1 text-sm font-bold">{c.name}</span>
                  <span className="text-[11px] font-bold text-quiet">{n} items</span>
                  <button
                    onClick={() => act("categoryMove", { categoryId: c.id, direction: "up" })}
                    disabled={i === 0}
                    className="tap text-quiet transition hover:text-body disabled:opacity-30"
                    aria-label={`Move ${c.name} up`}
                  >
                    <ChevronUp className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => act("categoryMove", { categoryId: c.id, direction: "down" })}
                    disabled={i === data.categories.length - 1}
                    className="tap text-quiet transition hover:text-body disabled:opacity-30"
                    aria-label={`Move ${c.name} down`}
                  >
                    <ChevronDown className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => {
                      setRenaming(c.id);
                      setDraft(c.name);
                    }}
                    className="tap text-quiet transition hover:text-body"
                    aria-label={`Rename ${c.name}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => act("categoryDelete", { categoryId: c.id })}
                    className="tap text-quiet transition hover:text-rose-500"
                    aria-label={`Delete ${c.name}`}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>
          );
        })}
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await act("categoryAdd", { name });
          if (ok) setName("");
        }}
        className="mt-3 flex gap-2"
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New section name"
          className={cn(inputCls, "mt-0 flex-1")}
        />
        <Button type="submit" disabled={name.trim().length < 2}>
          <Plus className="h-4 w-4" /> Add
        </Button>
      </form>
      <p className="mt-2 text-[11px] text-faint">
        Deleting a section keeps its items — they simply move to &ldquo;no section&rdquo; rather than
        disappearing.
      </p>
    </Card>
  );
}

/* ---------------- deals ---------------- */

function DealsTab({ data, act }: { data: VData; act: Act }) {
  const [productId, setProductId] = useState<number>(data.products[0]?.id ?? 0);
  const [price, setPrice] = useState("");
  const [limit, setLimit] = useState("10");
  const [hours, setHours] = useState(24);
  const prod = data.products.find((p) => p.id === productId);

  return (
    <>
      {data.deals.length === 0 && (
        <EmptyState
          icon={<Flame className="h-6 w-6" />}
          title="No live deals"
          sub="Flashy deal cards appear on the homepage the moment you launch one."
        />
      )}
      {data.deals.map((d) => (
        <Card key={d.id} className="flex items-center justify-between gap-3 p-4">
          <div className="min-w-0">
            <p className="text-sm font-extrabold">{d.productName}</p>
            <p className="mt-0.5 text-xs text-quiet">
              <span className="price font-bold" style={{ color: "var(--km-accent)" }}>
                {ksh(d.price)}
              </span>
              {" · "}
              {d.sold}/{d.stockLimit} claimed · ends in {hoursLeft(d.endsAt)}
            </p>
          </div>
          <span className="tint-accent shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold">Live</span>
        </Card>
      ))}

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!prod) return;
          const ok = await act("dealAdd", {
            productId,
            price: Number(price),
            stockLimit: Number(limit) || 10,
            hours,
          });
          if (ok) setPrice("");
        }}
        className="rounded-(--radius-lg) border border-dashed border-line2 bg-surface p-4"
      >
        <p className="flex items-center gap-1.5 text-sm font-extrabold">
          <Flame className="h-4 w-4" style={{ color: "var(--km-accent)" }} /> Create a hot deal
        </p>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
          <select
            value={productId}
            onChange={(e) => setProductId(Number(e.target.value))}
            className={cn(inputCls, "mt-0")}
          >
            {data.products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {ksh(p.price)}
              </option>
            ))}
          </select>
          <input
            value={price}
            onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))}
            inputMode="numeric"
            placeholder={`Deal price (below ${prod ? ksh(prod.price) : "normal"})`}
            className={cn(inputCls, "price mt-0")}
          />
          <input
            value={limit}
            onChange={(e) => setLimit(e.target.value.replace(/\D/g, ""))}
            inputMode="numeric"
            placeholder="How many?"
            className={cn(inputCls, "price mt-0")}
          />
          <div className="flex gap-2">
            {[12, 24, 48].map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHours(h)}
                className={cn(
                  "tap flex-1 rounded-(--radius-sm) border py-2.5 text-xs font-extrabold transition",
                  hours === h ? "border-transparent text-white shadow-sm" : "border-edge text-body/60 hover:border-(--km-primary)/40"
                )}
                style={hours === h ? { background: "var(--km-accent)" } : undefined}
              >
                {h}h
              </button>
            ))}
          </div>
        </div>
        <Button type="submit" variant="accent" full className="mt-3">
          Launch deal on the homepage
        </Button>
      </form>
    </>
  );
}

/* ---------------- platform fees ---------------- */

function SettlementsTab({ data }: { data: VData }) {
  const balance = data.feeBalance;
  const open = data.fees.filter((f) => f.status === "accrued" || f.status === "disputed");
  const settled = data.fees.filter((f) => f.status === "settled");
  const waived = data.fees.filter((f) => f.status === "waived");
  const openTotal = open.reduce((a, f) => a + f.platformFee, 0);

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-display text-lg font-extrabold">KijijiMall fees</h2>
        <span className="font-bold" style={{ color: "var(--km-accent)" }}>
          KSh {openTotal} outstanding
        </span>
      </div>
      <p className="text-sm text-quiet mb-6">
        Customer payments go straight to your M-Pesa till. What KijijiMall charges for the sale is the
        difference between your price and the platform fee shown here — that difference is what you owe us,
        and it is listed line by line so there is never a surprise. The payment terms are in your
        KijijiMall vendor agreement.
      </p>

      <div className="grid grid-cols-2 gap-4 mb-6 sm:grid-cols-4">
        <div className="rounded-(--radius-md) border border-edge p-4">
          <p className="text-[11px] font-bold text-quiet uppercase">You owe now</p>
          <p className="text-xl font-extrabold">KSh {balance.balance}</p>
          <p className="text-xs text-quiet">{open.length} orders</p>
        </div>
        <div className="rounded-(--radius-md) border border-edge p-4">
          <p className="text-[11px] font-bold text-quiet uppercase">Past due</p>
          <p className="text-xl font-extrabold text-amber-600">KSh {balance.overdue}</p>
          <p className="text-xs text-quiet">
            {balance.oldestDays > 0 ? `oldest is ${balance.oldestDays} days` : "all within terms"}
          </p>
        </div>
        <div className="rounded-(--radius-md) border border-edge p-4">
          <p className="text-[11px] font-bold text-quiet uppercase">Paid to us</p>
          <p className="text-xl font-extrabold">KSh {balance.paid}</p>
          <p className="text-xs text-quiet">{settled.length} orders settled</p>
        </div>
        <div className="rounded-(--radius-md) border border-edge p-4">
          <p className="text-[11px] font-bold text-quiet uppercase">Earned for us</p>
          <p className="text-xl font-extrabold">KSh {balance.accrued + balance.settled}</p>
          <p className="text-xs text-quiet">{balance.orders} sales</p>
        </div>
      </div>

      {balance.balance > 0 && (
        <div className="mb-6 rounded-(--radius-md) border border-(--km-accent)/40 bg-(--km-accent)/5 p-4">
          <p className="text-sm font-bold">How to pay</p>
          <p className="mt-1 text-xs text-quiet">
            Send the outstanding amount to the KijijiMall M-Pesa till shown on your statement, or ask
            your account manager for the paybill number. Payments are matched to your oldest fees first.
          </p>
        </div>
      )}

      <div className="space-y-2">
        {data.fees.length === 0 ? (
          <p className="text-sm text-quiet text-center py-4">
            No fees yet — they appear here after a sale is delivered and paid.
          </p>
        ) : (
          <ul className="space-y-2">
            {data.fees.slice(0, 40).map((f) => (
              <li
                key={f.id}
                className={cn(
                  "flex items-center justify-between gap-3 p-3 rounded-(--radius-md) border",
                  f.status === "accrued" || f.status === "disputed"
                    ? "border-edge bg-surface"
                    : "border-edge bg-mist/40"
                )}
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold">
                    {f.kind === "order_fee" ? "Platform fee on a sale" : f.kind}
                    {f.plan ? <span className="text-quiet font-normal"> · {f.plan}</span> : null}
                  </p>
                  <p className="text-xs text-quiet">
                    {f.accruedOn} · order total KSh {f.orderTotal} ·{" "}
                    {f.status === "accrued"
                      ? f.dueAt
                        ? `due ${new Date(f.dueAt).toLocaleDateString()}`
                        : "due on delivery"
                      : f.status === "settled"
                        ? `paid ${f.paidAt ? new Date(f.paidAt).toLocaleDateString() : ""}`
                        : f.status}
                  </p>
                </div>
                <span
                  className={cn(
                    "font-bold",
                    f.status === "accrued" || f.status === "disputed" ? "" : "text-quiet"
                  )}
                  style={
                    f.status === "accrued" || f.status === "disputed"
                      ? { color: "var(--km-accent)" }
                      : undefined
                  }
                >
                  KSh {f.platformFee}
                </span>
              </li>
            ))}
          </ul>
        )}

        {waived.length > 0 && (
          <p className="mt-4 text-xs text-quiet">
            {waived.length} line{waived.length === 1 ? "" : "s"} were written off by KijijiMall and are
            not payable.
          </p>
        )}
      </div>
    </Card>
  );
}

/* ---------------- settings ---------------- */

function ShopSettingsTab({ data, act }: { data: VData; act: Act }) {
  const [form, setForm] = useState({
    tagline: data.store.tagline,
    deliveryFee: String(data.store.deliveryFee),
    minOrder: String(data.store.minOrder),
    mpesaTill: data.store.mpesaTill ?? "",
    legalName: data.store.legalName ?? "",
    registrationNumber: data.store.registrationNumber ?? "",
    feePhone: data.store.feePhone ?? "",
  });
  const [saved, setSaved] = useState(false);

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const ok = await act("storeUpdate", {
          tagline: form.tagline,
          deliveryFee: Number(form.deliveryFee) || 0,
          minOrder: Number(form.minOrder) || 0,
          prepMinutes: data.store.prepMinutes,
          mpesaTill: form.mpesaTill,
          legalName: form.legalName,
          registrationNumber: form.registrationNumber,
          feePhone: form.feePhone,
        });
        if (ok) {
          setSaved(true);
          setTimeout(() => setSaved(false), 2000);
        }
      }}
      className="card space-y-4 p-5"
    >
      <div className="rounded-(--radius-md) border border-edge bg-surface2 p-3">
        <p className="text-xs font-extrabold">Where customers pay you</p>
        <p className="mt-0.5 text-[11px] text-quiet">
          Customers send the money straight to this till. KijijiMall shows it at checkout and on the order
          screen, so it has to be the number your business actually receives.
        </p>
      </div>
      <Field label="M-Pesa till / paybill number">
        <input
          value={form.mpesaTill}
          onChange={(e) => setForm({ ...form, mpesaTill: e.target.value })}
          placeholder="e.g. 123456 or 174379-2"
          className={inputCls}
        />
      </Field>
      <Field label="Business / legal name">
        <input
          value={form.legalName}
          onChange={(e) => setForm({ ...form, legalName: e.target.value })}
          placeholder="As it appears on your agreement"
          className={inputCls}
        />
      </Field>
      <Field label="Registration number (optional)">
        <input
          value={form.registrationNumber}
          onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
          placeholder="Business registration / permit number"
          className={inputCls}
        />
      </Field>
      <Field label="Phone for fee settlement (optional)">
        <input
          value={form.feePhone}
          onChange={(e) => setForm({ ...form, feePhone: e.target.value })}
          placeholder="Where we send the fee statement and payment request"
          className={inputCls}
        />
      </Field>
      <Field label="Store tagline">
        <input
          value={form.tagline}
          onChange={(e) => setForm({ ...form, tagline: e.target.value })}
          className={inputCls}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Delivery fee">
          <input
            value={form.deliveryFee}
            onChange={(e) => setForm({ ...form, deliveryFee: e.target.value.replace(/\D/g, "") })}
            inputMode="numeric"
            className={cn(inputCls, "price")}
          />
        </Field>
        <Field label="Minimum order">
          <input
            value={form.minOrder}
            onChange={(e) => setForm({ ...form, minOrder: e.target.value.replace(/\D/g, "") })}
            inputMode="numeric"
            className={cn(inputCls, "price")}
          />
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
      <p className="text-xs leading-relaxed text-quiet">
        KijijiMall collects a 10% commission and pays out every Friday via M-Pesa.
      </p>
    </form>
  );
}
