"use client";

import { useState } from "react";
import { Bell, Package, Flame, SlidersHorizontal, CircleDollarSign, Plus, Search, Check, X, Pencil, Tag, LayoutGrid, ChevronUp, ChevronDown, AlertTriangle, Truck, Clock } from "lucide-react";
import { cn, ksh, hoursLeft, timeAgo } from "@/lib/utils";
import { Button, Card, EmptyState, Field, Toast, inputCls } from "@/components/ui";
import { StatusPill, OrderItems } from "../VendorShell";
import type { VData, VOrder, VProduct, Act } from "../shared";
import { isActive } from "../shared";


export function BulkPricesTab({ data, act }: { data: VData; act: Act }) {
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
          A quick percentage adjustment for supplier price changes. Preview it, then save only what you want.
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
          <span>Current â†’ New</span>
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


