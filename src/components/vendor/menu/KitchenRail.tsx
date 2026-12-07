"use client";

import { useEffect, useState } from "react";
import { Bell, ChefHat, Clock, Flame, SlidersHorizontal, CircleDollarSign, Plus, Check, X, Pencil, Timer, PauseCircle, PlayCircle, ListPlus, ChevronUp, ChevronDown } from "lucide-react";
import { cn, ksh } from "@/lib/utils";
import { Button, Card, EmptyState, Field, Toast, inputCls } from "@/components/ui";
import { StatusPill, OrderItems, NewOrderAlert } from "../VendorShell";
import type { VData, VOrder, VProduct, Act } from "../shared";


export function KitchenRail({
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
  const [riderId, setRiderId] = useState<number>(0);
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
          o.riderId ? (
            <Button onClick={() => run("pickup", { orderId: o.id })} disabled={busy} size="sm" variant="ink" full>
              Rider picked up
            </Button>
          ) : (
            <p className="rounded-(--radius-sm) bg-mist/60 p-2.5 text-center text-[11px] font-bold text-quiet">
              Ready and waiting for a rider to claim it.
            </p>
          )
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
      <option value={0}>Rider pool (unassigned)</option>
      {riders.map((r) => (
        <option key={r.id} value={r.id}>
          Hand to {r.name}
        </option>
      ))}
    </select>
  );
}

/* ---------------- menu (dishes with add-ons) ---------------- */


