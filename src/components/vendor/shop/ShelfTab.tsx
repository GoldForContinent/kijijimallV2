"use client";

import { useState } from "react";
import { Bell, Package, Flame, SlidersHorizontal, CircleDollarSign, Plus, Search, Check, X, Pencil, Tag, LayoutGrid, ChevronUp, ChevronDown, AlertTriangle, Truck, Clock } from "lucide-react";
import { cn, ksh, hoursLeft, timeAgo } from "@/lib/utils";
import { Button, Card, EmptyState, Field, Toast, inputCls } from "@/components/ui";
import { StatusPill, OrderItems } from "../VendorShell";
import type { VData, VOrder, VProduct, Act } from "../shared";
import { isActive } from "../shared";
import { childCategories, rootCategories, rootIdFor } from "@/lib/store-categories";


export function ShelfTab({ data, act }: { data: VData; act: Act }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<number | "all">("all");
  const [toast, setToast] = useState<string | null>(null);
  const [editing, setEditing] = useState<VProduct | null>(null);
  const [adding, setAdding] = useState(false);

  const roots = rootCategories(data.categories);
  const list = data.products.filter(
    (p) =>
      (cat === "all" || rootIdFor(data.categories, p.categoryId) === cat) &&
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
        {roots.map((c) => {
          const n = data.products.filter((p) => rootIdFor(data.categories, p.categoryId) === c.id).length;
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
          sub="Add your first item with a name, a price, and a shelf."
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
          {rootCategories(data.categories).flatMap((root) => [
            <option key={root.id} value={root.id}>
              {root.name}
            </option>,
            ...childCategories(data.categories, root.id).map((child) => (
              <option key={child.id} value={child.id}>
                {"\u00a0\u00a0\u00a0— "}
                {child.name}
              </option>
            )),
          ])}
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
                {rootCategories(data.categories).flatMap((root) => [
                  <option key={root.id} value={root.id}>
                    {root.name}
                  </option>,
                  ...childCategories(data.categories, root.id).map((child) => (
                    <option key={child.id} value={child.id}>
                      {"\u00a0\u00a0\u00a0— "}
                      {child.name}
                    </option>
                  )),
                ])}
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


