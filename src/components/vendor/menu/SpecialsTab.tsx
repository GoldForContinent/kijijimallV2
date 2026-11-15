"use client";

import { useEffect, useState } from "react";
import { Bell, ChefHat, Clock, Flame, SlidersHorizontal, CircleDollarSign, Plus, Check, X, Pencil, Timer, PauseCircle, PlayCircle, ListPlus, ChevronUp, ChevronDown } from "lucide-react";
import { cn, ksh } from "@/lib/utils";
import { Button, Card, EmptyState, Field, Toast, inputCls } from "@/components/ui";
import { StatusPill, OrderItems, NewOrderAlert } from "../VendorShell";
import type { VData, VOrder, VProduct, Act } from "../shared";


export function SpecialsTab({ data, act }: { data: VData; act: Act }) {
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
              Â· {d.sold}/{d.stockLimit} claimed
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
                {p.name} â€” {ksh(p.price)}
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


