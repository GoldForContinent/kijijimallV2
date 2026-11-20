"use client";

import { useState } from "react";
import { Bell, Package, Flame, SlidersHorizontal, CircleDollarSign, Plus, Search, Check, X, Pencil, Tag, LayoutGrid, ChevronUp, ChevronDown, AlertTriangle, Truck, Clock } from "lucide-react";
import { cn, ksh, hoursLeft, timeAgo } from "@/lib/utils";
import { Button, Card, EmptyState, Field, Toast, inputCls } from "@/components/ui";
import { StatusPill, OrderItems } from "../VendorShell";
import type { VData, VOrder, VProduct, Act } from "../shared";
import { isActive } from "../shared";


export function SectionsTab({ data, act }: { data: VData; act: Act }) {
  const [name, setName] = useState("");
  const [renaming, setRenaming] = useState<number | null>(null);
  const [draft, setDraft] = useState("");

  return (
    <Card className="p-4">
      <p className="flex items-center gap-1.5 text-sm font-extrabold">
        <LayoutGrid className="h-4 w-4" /> Shop sections
      </p>
      <p className="mt-1 text-xs text-quiet">
        The aisles customers scroll through, such as groceries, drinks, and household items. Items sit under a section, and
        the order here is the order on your storefront.
      </p>

      <div className="mt-3 space-y-2">
        {data.categories.length === 0 && (
          <p className="rounded-(--radius-md) border border-dashed border-line2 p-3 text-center text-[11px] text-faint">
            No sections yet. Add your first aisle.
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
        Deleting a section keeps its items. They move to &ldquo;no section&rdquo; rather than
        disappearing.
      </p>
    </Card>
  );
}

/* ---------------- deals ---------------- */


