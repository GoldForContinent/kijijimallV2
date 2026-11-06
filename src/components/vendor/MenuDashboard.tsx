"use client";

import { useEffect, useState } from "react";
import {
  Bell,
  ChefHat,
  Clock,
  Flame,
  SlidersHorizontal,
  CircleDollarSign,
  Plus,
  Check,
  X,
  Pencil,
  Timer,
  PauseCircle,
  PlayCircle,
  ListPlus,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import { cn, ksh } from "@/lib/utils";
import { Button, Card, EmptyState, Field, Toast, inputCls } from "@/components/ui";
import { VendorShell, StatusPill, OrderItems, NewOrderAlert } from "./VendorShell";
import { StoreSettings } from "./StoreSettings";
import type { VData, VOrder, VProduct, Act } from "./shared";
import { useVendorData } from "./shared";

/* ==========================================================================
   MENU DASHBOARD — restaurants, cafés, kibandas, caterers, home cooks.

   The mental model is a *kitchen line*, not a shelf. Food is cooked to order,
   stocks don't run out mid-service, and the binding constraint is time. So the
   home tab is a ticket rail you work left-to-right, dishes are organised as
   courses with add-ons, and there's a one-tap busy mode for when the pass is
   slammed.
   ========================================================================== */

type Vendor = ReturnType<typeof useVendorData>;

const PREP_PRESETS = [15, 25, 40, 60];

export function MenuDashboard({ vendor }: { vendor: Vendor }) {
  const { data, err, act, sound, setSound, placed, showAlert, ack } = vendor;
  const [tab, setTab] = useState("rail");

  const d = data!;
  const cooking = d.orders.filter((o) => ["placed", "accepted", "preparing"].includes(o.status));
  const serving = d.orders.filter((o) => ["ready", "on_the_way"].includes(o.status));
  const done = d.orders.filter((o) => !["placed", "accepted", "preparing", "ready", "on_the_way"].includes(o.status));

  const tabs = [
    { key: "rail", label: "Kitchen rail", icon: <ChefHat className="h-4 w-4" />, badge: cooking.length },
    { key: "menu", label: "Menu", icon: <ListPlus className="h-4 w-4" /> },
    { key: "sections", label: "Sections", icon: <SlidersHorizontal className="h-4 w-4" /> },
    { key: "deals", label: "Specials", icon: <Flame className="h-4 w-4" /> },
    { key: "settings", label: "Service", icon: <Timer className="h-4 w-4" /> },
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
      blurb="Work the pass left to right — accept, cook, hand off. Flip busy mode when the kitchen backs up."
      stats={[
        { icon: <ChefHat className="h-4 w-4" />, label: "On the pass", value: String(cooking.length), hot: cooking.length > 0 },
        { icon: <CircleDollarSign className="h-4 w-4" />, label: "Today's takings", value: ksh(d.today.revenue) },
        { icon: <Clock className="h-4 w-4" />, label: "Prep time", value: `${d.store.prepMinutes} min` },
        { icon: <Flame className="h-4 w-4" />, label: "Dishes sold today", value: String(d.today.unitsSold) },
      ]}
      alert={
        placed && showAlert ? (
          <NewOrderAlert
            order={placed}
            acceptLabel="Start cooking"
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
      {tab === "rail" && <KitchenRail cooking={cooking} serving={serving} done={done} riders={d.riders} act={act} />}
      {tab === "menu" && <MenuTab data={d} act={act} />}
      {tab === "sections" && <SectionsTab data={d} act={act} />}
      {tab === "deals" && <SpecialsTab data={d} act={act} />}
      {tab === "settings" && <StoreSettings storeId={d.store.id} storeSlug={d.store.slug} />}
    </VendorShell>
  );
}

/* ---------------- kitchen rail ---------------- */

function KitchenRail({
  cooking,
  serving,
  done,
  riders,
  act,
}: {
  cooking: VOrder[];
  serving: VOrder[];
  done: VOrder[];
  riders: VData["riders"];
  act: Act;
}) {
  return (
    <>
      {/* column-style rail: three lanes side by side on wide screens */}
      <div className="grid gap-3.5 lg:grid-cols-3">
        <Rail lane="To cook" tone="sky" count={cooking.length}>
          {cooking.length === 0 ? (
            <RailEmpty text="Nothing waiting on the pass." />
          ) : (
            cooking.map((o) => <Ticket key={o.id} o={o} riders={riders} act={act} />)
          )}
        </Rail>

        <Rail lane="Ready / out" tone="violet" count={serving.length}>
          {serving.length === 0 ? (
            <RailEmpty text="Plated dishes show up here." />
          ) : (
            serving.map((o) => <Ticket key={o.id} o={o} riders={riders} act={act} />)
          )}
        </Rail>

        <Rail lane="Done today" tone="emerald" count={done.length}>
          {done.length === 0 ? (
            <RailEmpty text="Completed orders land here." />
          ) : (
            done.slice(0, 12).map((o) => (
              <div
                key={o.id}
                className="flex items-center justify-between gap-2 rounded-(--radius-md) border border-edge bg-surface/60 p-3 text-xs"
              >
                <span className="price font-bold">{o.orderNo}</span>
                <StatusPill order={o} />
                <span className="price font-extrabold">{ksh(o.total)}</span>
              </div>
            ))
          )}
        </Rail>
      </div>
    </>
  );
}

function Rail({
  lane,
  tone,
  count,
  children,
}: {
  lane: string;
  tone: "sky" | "violet" | "emerald";
  count: number;
  children: React.ReactNode;
}) {
  const dot = {
    sky: "bg-sky-500",
    violet: "bg-violet-500",
    emerald: "bg-emerald-500",
  }[tone];
  return (
    <div className="rounded-(--radius-lg) border border-edge bg-mist/30 p-3">
      <div className="mb-2.5 flex items-center gap-2 px-1">
        <span className={cn("h-2 w-2 rounded-full", dot)} />
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">{lane}</p>
        <span className="ml-auto text-[11px] font-extrabold text-quiet">{count}</span>
      </div>
      <div className="space-y-2.5">{children}</div>
    </div>
  );
}

function RailEmpty({ text }: { text: string }) {
  return (
    <p className="rounded-(--radius-md) border border-dashed border-line2 p-4 text-center text-[11px] text-faint">
      {text}
    </p>
  );
}

function Ticket({
  o,
  riders,
  act,
}: {
  o: VOrder;
  riders: VData["riders"];
  act: Act;
}) {
  const [riderId, setRiderId] = useState<number>(riders[0]?.id ?? 0);
  const [busy, setBusy] = useState(false);
  const [mins, setMins] = useState(() =>
    Math.max(0, Math.round((Date.now() - new Date(o.createdAt).getTime()) / 60000))
  );

  useEffect(() => {
    const t = setInterval(() => {
      setMins(Math.max(0, Math.round((Date.now() - new Date(o.createdAt).getTime()) / 60000)));
    }, 60000);
    return () => clearInterval(t);
  }, [o.createdAt]);

  const run = async (a: string, p: Record<string, unknown> = {}) => {
    setBusy(true);
    await act(a, p);
    setBusy(false);
  };

  const late = mins >= 20 && o.status !== "ready";

  return (
    <Card className={cn("anim-fade-up p-3.5", late && "ring-1 ring-rose-400/50")}>
      <div className="flex items-center justify-between gap-2">
        <span className="price font-display text-sm font-extrabold">{o.orderNo}</span>
        <span className={cn("flex items-center gap-1 text-[11px] font-extrabold", late ? "text-rose-600 dark:text-rose-400" : "text-quiet")}>
          <Clock className="h-3 w-3" /> {mins}m
        </span>
      </div>
      <p className="mt-1 text-xs font-semibold">
        {o.customerName} <span className="font-normal text-quiet">· {mins}m ago</span>
      </p>
      <div className="mt-2">
        <StatusPill order={o} />
      </div>

      <OrderItems order={o} />

      {o.notes && (
        <p className="mt-2 rounded-(--radius-sm) bg-amber-50 p-2 text-[11px] text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
          👨‍🍳 {o.notes}
        </p>
      )}

      <p className="price mt-2 text-right font-display font-extrabold">{ksh(o.total)}</p>

      <div className="mt-3 space-y-2">
        {o.status === "placed" && (
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={() => run("reject", { orderId: o.id })} disabled={busy} variant="outline" size="sm" full>
              Reject
            </Button>
            <Button onClick={() => run("accept", { orderId: o.id })} disabled={busy} size="sm" full>
              Start cooking
            </Button>
          </div>
        )}

        {o.status === "preparing" && (
          <div className="space-y-2">
            {riders.length > 0 && <RiderSelect riders={riders} value={riderId} onChange={setRiderId} />}
            <Button
              onClick={() => run("ready", { orderId: o.id, ...(riders.length > 0 && riderId ? { riderId } : {}) })}
              disabled={busy}
              size="sm"
              full
            >
              <Check className="h-4 w-4" /> {riders.length > 0 ? "Plated · ready" : "Mark ready"}
            </Button>
            <p className="text-center text-[10px] text-quiet">Rider can claim from the pool once ready</p>
          </div>
        )}

        {o.status === "ready" && (
          <Button onClick={() => run("pickup", { orderId: o.id })} disabled={busy} size="sm" variant="ink" full>
            Rider picked up
          </Button>
        )}

        {o.status === "on_the_way" && (
          <p className="rounded-(--radius-sm) bg-mist/60 p-2.5 text-center text-[11px] font-bold text-quiet">
            With the rider · OTP on handover
          </p>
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
      className="w-full rounded-full border border-edge bg-surface2 px-3.5 py-2.5 text-xs font-bold outline-none transition focus:border-(--km-primary)"
    >
      {riders.map((r) => (
        <option key={r.id} value={r.id}>
          Hand to {r.name}
        </option>
      ))}
    </select>
  );
}

/* ---------------- menu (dishes with add-ons) ---------------- */

function MenuTab({ data, act }: { data: VData; act: Act }) {
  const [editing, setEditing] = useState<VProduct | null>(null);
  const [adding, setAdding] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 1800);
  };

  const bySection = data.categories.map((c) => ({
    cat: c,
    items: data.products.filter((p) => p.categoryId === c.id),
  }));
  const uncategorised = data.products.filter((p) => !p.categoryId);

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-quiet">
          {data.products.length} dishes across {data.categories.length} sections
        </p>
        <Button onClick={() => setAdding((v) => !v)} variant={adding ? "outline" : "primary"}>
          {adding ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {adding ? "Cancel" : "Add dish"}
        </Button>
      </div>

      {adding && <AddDishForm data={data} act={act} onDone={() => { setAdding(false); flash("Dish added"); }} />}

      {data.products.length === 0 && (
        <EmptyState
          icon={<ChefHat className="h-6 w-6" />}
          title="Your menu is empty"
          sub="Add your first dish — give it a price, a course and any add-ons."
        />
      )}

      {[...bySection, { cat: { id: 0, name: "Uncategorised" }, items: uncategorised }]
        .filter((s) => s.items.length > 0)
        .map(({ cat, items }) => (
          <div key={cat.id}>
            <p className="mb-2 flex items-center gap-2 pt-2 text-[11px] font-extrabold uppercase tracking-wider text-quiet">
              {cat.name}
              <span className="text-faint">{items.length}</span>
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {items.map((p) => {
                const opts = optionSummary(p);
                return (
                  <Card key={p.id} className="flex items-start gap-3 p-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-(--radius-sm) tint text-xs font-extrabold">
                      {p.name.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">{p.name}</p>
                      {p.description && <p className="mt-0.5 line-clamp-2 text-[11px] text-quiet">{p.description}</p>}
                      <p className="price mt-1 text-sm font-extrabold">{ksh(p.price)}</p>
                      {opts && (
                        <p className="mt-1 text-[10px] font-bold text-quiet">
                          <span className="tint-accent rounded-full px-2 py-0.5">{opts}</span>
                        </p>
                      )}
                    </div>
                    <button
                      onClick={() => setEditing(p)}
                      className="tap flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-mist text-body/70 transition hover:bg-mist/70"
                      aria-label={`Edit ${p.name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </Card>
                );
              })}
            </div>
          </div>
        ))}

      {editing && (
        <DishForm
          p={editing}
          data={data}
          act={act}
          onClose={() => setEditing(null)}
          onDone={() => {
            setEditing(null);
            flash("Dish updated");
          }}
        />
      )}

      {toast && <Toast>{toast}</Toast>}
    </>
  );
}

function optionSummary(p: VProduct): string | null {
  const opts = p.options;
  if (!opts || opts.length === 0) return null;
  return opts.map((o) => `${o.label} (${o.choices.length})`).join(" · ");
}

function AddDishForm({ data, act, onDone }: { data: VData; act: Act; onDone: () => void }) {
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [price, setPrice] = useState("");
  const [cat, setCat] = useState<number>(data.categories[0]?.id ?? 0);
  const [busy, setBusy] = useState(false);

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const ok = await act("productAdd", {
          name,
          description: desc,
          price: Number(price),
          categoryId: cat || null,
          stock: 999,
        });
        if (ok) {
          setName("");
          setDesc("");
          setPrice("");
          onDone();
        }
        setBusy(false);
      }}
      className="rounded-(--radius-lg) border border-dashed border-line2 bg-surface p-4"
    >
      <p className="flex items-center gap-1.5 text-sm font-extrabold">
        <Plus className="h-4 w-4" /> New dish
      </p>
      <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Dish name"
          className={cn(inputCls, "mt-0")}
        />
        <input
          value={price}
          onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))}
          inputMode="numeric"
          placeholder="Price"
          className={cn(inputCls, "price mt-0")}
        />
        <input
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
          placeholder="Short description (optional)"
          className={cn(inputCls, "mt-0 sm:col-span-2")}
        />
        <select value={cat} onChange={(e) => setCat(Number(e.target.value))} className={cn(inputCls, "mt-0")}>
          {data.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <Button type="submit" disabled={busy || name.trim().length < 2 || !price} full>
          Add to menu
        </Button>
      </div>
    </form>
  );
}

/* Full dish editor with add-ons — the restaurant-specific superpower. */
function DishForm({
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
  type Opt = { id: string; label: string; required: boolean; choices: { label: string; price: number }[] };
  const existing = p.options ?? [];

  const [name, setName] = useState(p.name);
  const [desc, setDesc] = useState(p.description ?? "");
  const [price, setPrice] = useState(String(p.price));
  const [cat, setCat] = useState<number | 0>(p.categoryId ?? 0);
  const [opts, setOpts] = useState<Opt[]>(existing);
  const [busy, setBusy] = useState(false);

  const addOption = () =>
    setOpts((o) => [...o, { id: `opt${Date.now()}`, label: "", required: false, choices: [{ label: "", price: 0 }] }]);

  const updateOption = (i: number, patch: Partial<Opt>) =>
    setOpts((o) => o.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  const addChoice = (i: number) =>
    setOpts((o) => o.map((x, j) => (j === i ? { ...x, choices: [...x.choices, { label: "", price: 0 }] } : x)));

  const updateChoice = (i: number, ci: number, patch: { label?: string; price?: number }) =>
    setOpts((o) =>
      o.map((x, j) =>
        j === i ? { ...x, choices: x.choices.map((c, k) => (k === ci ? { ...c, ...patch } : c)) } : x
      )
    );

  const removeChoice = (i: number, ci: number) =>
    setOpts((o) => o.map((x, j) => (j === i ? { ...x, choices: x.choices.filter((_, k) => k !== ci) } : x)));

  const removeOption = (i: number) => setOpts((o) => o.filter((_, j) => j !== i));

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/70 backdrop-blur-sm sm:items-center sm:p-5">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const cleanOpts = opts
            .filter((o) => o.label.trim() && o.choices.some((c) => c.label.trim()))
            .map((o) => ({
              ...o,
              label: o.label.trim(),
              choices: o.choices.filter((c) => c.label.trim()).map((c) => ({ label: c.label.trim(), price: Number(c.price) || 0 })),
            }));
          const ok = await act("productUpdate", {
            productId: p.id,
            name,
            description: desc,
            price: Number(price),
            categoryId: cat || null,
            options: cleanOpts,
          });
          setBusy(false);
          if (ok) onDone();
        }}
        className="anim-fade-up max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-(--radius-xl) bg-surface p-5 shadow-2xl sm:rounded-(--radius-xl)"
      >
        <div className="flex items-center justify-between">
          <p className="font-display text-base font-extrabold">Edit dish</p>
          <button type="button" onClick={onClose} className="tap text-quiet transition hover:text-body">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-3.5">
          <Field label="Dish name">
            <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Description">
            <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={2} className={inputCls} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Price">
              <input
                value={price}
                onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))}
                inputMode="numeric"
                className={cn(inputCls, "price")}
              />
            </Field>
            <Field label="Section">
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

          {/* add-ons */}
          <div className="rounded-(--radius-md) border border-dashed border-line2 p-3.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-extrabold uppercase tracking-wider text-quiet">Add-ons & choices</p>
              <button type="button" onClick={addOption} className="tap text-xs font-extrabold" style={{ color: "var(--km-accent)" }}>
                + Add group
              </button>
            </div>

            {opts.length === 0 && (
              <p className="mt-2 text-[11px] text-faint">
                e.g. &ldquo;Add mutton&rdquo;, &ldquo;Spice level&rdquo;, &ldquo;Extra kachumbari&rdquo;. Each choice can add to the price.
              </p>
            )}

            <div className="mt-3 space-y-3">
              {opts.map((o, i) => (
                <div key={o.id} className="rounded-(--radius-sm) bg-mist/40 p-3">
                  <div className="flex items-center gap-2">
                    <input
                      value={o.label}
                      onChange={(e) => updateOption(i, { label: e.target.value })}
                      placeholder="Group label (e.g. Add mutton)"
                      className={cn(inputCls, "mt-0 flex-1 text-xs")}
                    />
                    <button
                      type="button"
                      onClick={() => removeOption(i)}
                      className="tap shrink-0 text-quiet transition hover:text-rose-500"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="mt-2 space-y-1.5">
                    {o.choices.map((c, ci) => (
                      <div key={ci} className="flex items-center gap-2">
                        <input
                          value={c.label}
                          onChange={(e) => updateChoice(i, ci, { label: e.target.value })}
                          placeholder="Choice"
                          className={cn(inputCls, "mt-0 flex-1 py-2 text-xs")}
                        />
                        <input
                          value={c.price === 0 ? "" : String(c.price)}
                          onChange={(e) => updateChoice(i, ci, { price: Number(e.target.value.replace(/\D/g, "")) || 0 })}
                          placeholder="+KSh"
                          inputMode="numeric"
                          className={cn(inputCls, "price mt-0 w-20 py-2 text-right text-xs")}
                        />
                        <button
                          type="button"
                          onClick={() => removeChoice(i, ci)}
                          className="tap shrink-0 text-quiet transition hover:text-rose-500"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => addChoice(i)}
                      className="tap text-[11px] font-extrabold text-quiet transition hover:text-body"
                    >
                      + choice
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5 flex gap-2.5">
          <button
            type="button"
            onClick={async () => {
              setBusy(true);
              const ok = await act("productDelete", { productId: p.id });
              setBusy(false);
              if (ok) onDone();
            }}
            disabled={busy}
            className="tap rounded-full border border-edge px-4 py-3 text-sm font-extrabold text-rose-600 transition hover:border-rose-300 dark:text-rose-400"
          >
            Remove
          </button>
          <Button type="submit" disabled={busy} full>
            <Check className="h-4 w-4" /> Save dish
          </Button>
        </div>
      </form>
    </div>
  );
}

/* ---------------- sections (courses) ---------------- */

function SectionsTab({ data, act }: { data: VData; act: Act }) {
  const [name, setName] = useState("");
  const [renaming, setRenaming] = useState<number | null>(null);
  const [draft, setDraft] = useState("");

  return (
    <>
      <Card className="p-4">
        <p className="flex items-center gap-1.5 text-sm font-extrabold">
          <SlidersHorizontal className="h-4 w-4" /> Menu sections
        </p>
        <p className="mt-1 text-xs text-quiet">
          Courses customers scroll through — Starters, Mains, Drinks. Dishes sit under a section.
        </p>

        <div className="mt-3 space-y-2">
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
                    <span className="text-[11px] font-bold text-quiet">{n} dishes</span>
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
      </Card>
    </>
  );
}

/* ---------------- specials ---------------- */

function SpecialsTab({ data, act }: { data: VData; act: Act }) {
  const [productId, setProductId] = useState<number>(data.products[0]?.id ?? 0);
  const [price, setPrice] = useState("");
  const [limit, setLimit] = useState("15");
  const [hours, setHours] = useState(24);
  const prod = data.products.find((p) => p.id === productId);

  return (
    <>
      {data.deals.length === 0 && (
        <EmptyState
          icon={<Flame className="h-6 w-6" />}
          title="No specials running"
          sub="A today's-special card goes straight onto the homepage."
        />
      )}
      {data.deals.map((d) => (
        <Card key={d.id} className="flex items-center justify-between gap-3 p-4">
          <div className="min-w-0">
            <p className="text-sm font-extrabold">{d.productName}</p>
            <p className="mt-0.5 text-xs text-quiet">
              <span className="price font-bold" style={{ color: "var(--km-accent)" }}>
                {ksh(d.price)}
              </span>{" "}
              · {d.sold}/{d.stockLimit} claimed
            </p>
          </div>
          <span className="tint-accent shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold">Live</span>
        </Card>
      ))}

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!prod) return;
          const ok = await act("dealAdd", { productId, price: Number(price), stockLimit: Number(limit) || 15, hours });
          if (ok) setPrice("");
        }}
        className="rounded-(--radius-lg) border border-dashed border-line2 bg-surface p-4"
      >
        <p className="flex items-center gap-1.5 text-sm font-extrabold">
          <Flame className="h-4 w-4" style={{ color: "var(--km-accent)" }} /> Today&apos;s special
        </p>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
          <select value={productId} onChange={(e) => setProductId(Number(e.target.value))} className={cn(inputCls, "mt-0")}>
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
            placeholder="Special price"
            className={cn(inputCls, "price mt-0")}
          />
          <input
            value={limit}
            onChange={(e) => setLimit(e.target.value.replace(/\D/g, ""))}
            inputMode="numeric"
            placeholder="How many plates?"
            className={cn(inputCls, "price mt-0")}
          />
          <div className="flex gap-2">
            {[6, 12, 24].map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHours(h)}
                className={cn(
                  "tap flex-1 rounded-(--radius-sm) border py-2.5 text-xs font-extrabold transition",
                  hours === h ? "border-transparent text-white shadow-sm" : "border-edge text-body/60"
                )}
                style={hours === h ? { background: "var(--km-accent)" } : undefined}
              >
                {h}h
              </button>
            ))}
          </div>
        </div>
        <Button type="submit" variant="accent" full className="mt-3">
          Put it on the homepage
        </Button>
      </form>
    </>
  );
}

/* ---------------- service (prep time + busy mode) ---------------- */

function ServiceTab({ data, act }: { data: VData; act: Act }) {
  const [prep, setPrep] = useState(data.store.prepMinutes);
  const [tagline, setTagline] = useState(data.store.tagline);
  const [busyMinutes, setBusyMinutes] = useState(30);
  const [saved, setSaved] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 1800);
  };

  return (
    <>
      <Card className="p-4">
        <p className="flex items-center gap-1.5 text-sm font-extrabold">
          {data.store.isOpen ? (
            <PlayCircle className="h-4 w-4" style={{ color: "var(--km-primary)" }} />
          ) : (
            <PauseCircle className="h-4 w-4" style={{ color: "var(--km-accent)" }} />
          )}
          Kitchen status
        </p>
        <p className="mt-1 text-xs text-quiet">
          {data.store.isOpen
            ? "You're accepting orders. Flip busy mode if the pass is backed up — customers see a longer wait instead of a rejection."
            : "You're paused. Orders won't reach the kitchen until you reopen."}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <Button onClick={() => act("toggleOpen")} variant={data.store.isOpen ? "outline" : "primary"}>
            {data.store.isOpen ? "Pause orders" : "Reopen kitchen"}
          </Button>
        </div>

        <div className="mt-4 rounded-(--radius-md) border border-dashed border-line2 p-3.5">
          <p className="text-xs font-extrabold uppercase tracking-wider text-quiet">Busy mode</p>
          <p className="mt-1 text-[11px] text-quiet">
            Pauses new orders and shows customers a longer prep time — for when the kitchen is slammed.
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {[15, 30, 60].map((m) => (
              <button
                key={m}
                onClick={() => setBusyMinutes(m)}
                className={cn(
                  "tap rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition",
                  busyMinutes === m ? "border-transparent bg-ink text-white" : "border-edge text-body/70"
                )}
              >
                {m} min
              </button>
            ))}
            <Button
              variant="accent"
              size="sm"
              onClick={async () => {
                const ok = await act("busyMode", { minutes: busyMinutes });
                if (ok) flash(`Busy for ${busyMinutes} min`);
              }}
            >
              Go busy
            </Button>
          </div>
        </div>
      </Card>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await act("storeUpdate", {
            tagline,
            deliveryFee: data.store.deliveryFee,
            minOrder: data.store.minOrder,
            prepMinutes: prep,
          });
          if (ok) {
            setSaved(true);
            setTimeout(() => setSaved(false), 2000);
          }
        }}
        className="card space-y-4 p-5"
      >
        <p className="flex items-center gap-1.5 text-sm font-extrabold">
          <Timer className="h-4 w-4" /> Prep time & profile
        </p>
        <Field label="Kitchen tagline">
          <input value={tagline} onChange={(e) => setTagline(e.target.value)} className={inputCls} />
        </Field>
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">Typical prep time</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {PREP_PRESETS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setPrep(m)}
                className={cn(
                  "tap rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition",
                  prep === m ? "border-transparent bg-ink text-white" : "border-edge text-body/70"
                )}
              >
                {m} min
              </button>
            ))}
            <input
              value={prep}
              onChange={(e) => setPrep(Math.max(5, Number(e.target.value.replace(/\D/g, "")) || 5))}
              inputMode="numeric"
              className={cn(inputCls, "price mt-0 w-20 text-center")}
            />
          </div>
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

      {toast && <Toast>{toast}</Toast>}
    </>
  );
}
