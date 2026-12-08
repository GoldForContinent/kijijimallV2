"use client";

import { useEffect, useState } from "react";
import { Bell, ChefHat, Clock, Flame, SlidersHorizontal, CircleDollarSign, Plus, Check, X, Pencil, Timer, PauseCircle, PlayCircle, ListPlus, ChevronUp, ChevronDown } from "lucide-react";
import { cn, ksh } from "@/lib/utils";
import { Button, Card, EmptyState, Field, Toast, inputCls } from "@/components/ui";
import { StatusPill, OrderItems, NewOrderAlert } from "../VendorShell";
import type { VData, VOrder, VProduct, Act } from "../shared";
import { childCategories, rootCategories, rootIdFor } from "@/lib/store-categories";


export function MenuTab({ data, act }: { data: VData; act: Act }) {
  const [editing, setEditing] = useState<VProduct | null>(null);
  const [adding, setAdding] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 1800);
  };

  const bySection = rootCategories(data.categories).map((c) => ({
    cat: c,
    items: data.products.filter((p) => rootIdFor(data.categories, p.categoryId) === c.id),
  }));
  const uncategorised = data.products.filter((p) => !p.categoryId);
  const menuSections = rootCategories(data.categories);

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
          sub="Add your first dish with a price, a course, and any add-ons."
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


