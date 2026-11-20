"use client";

import { useEffect, useState } from "react";
import { Bell, ChefHat, Clock, Flame, SlidersHorizontal, CircleDollarSign, Plus, Check, X, Pencil, Timer, PauseCircle, PlayCircle, ListPlus, ChevronUp, ChevronDown } from "lucide-react";
import { cn, ksh } from "@/lib/utils";
import { Button, Card, EmptyState, Field, Toast, inputCls } from "@/components/ui";
import { StatusPill, OrderItems, NewOrderAlert } from "../VendorShell";
import type { VData, VOrder, VProduct, Act } from "../shared";


export function SectionsTab({ data, act }: { data: VData; act: Act }) {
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
          Courses customers scroll through, such as starters, mains, and drinks. Dishes sit under a section.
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


