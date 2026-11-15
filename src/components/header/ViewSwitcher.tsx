"use client";

import { useEffect, useRef, useState } from "react";
import { Bike, Check, ChevronDown, ShieldCheck, User2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function ViewSwitcher({
  view,
  onChange,
}: {
  view: "admin" | "customer" | "rider";
  onChange: (v: "admin" | "customer" | "rider") => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const label = view === "customer" ? "Customer view" : view === "rider" ? "Rider view" : "Admin view";
  const Icon = view === "customer" ? User2 : view === "rider" ? Bike : ShieldCheck;

  const options: { key: "admin" | "customer" | "rider"; label: string; sub: string; icon: React.ReactNode }[] = [
    { key: "admin", label: "Admin view", sub: "Operations & controls", icon: <ShieldCheck className="h-4 w-4" /> },
    { key: "customer", label: "Customer view", sub: "Browse, cart & checkout", icon: <User2 className="h-4 w-4" /> },
    { key: "rider", label: "Rider view", sub: "Deliveries & fleet", icon: <Bike className="h-4 w-4" /> },
  ];

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "tap flex h-9 items-center gap-1.5 rounded-full border bg-surface px-2.5 text-[11px] font-extrabold uppercase tracking-wider transition md:h-10 md:px-3",
          open ? "border-(--km-primary)/50" : "border-edge hover:border-(--km-primary)/40"
        )}
        aria-label={`Switch view, currently ${label}`}
      >
        <Icon className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">{label}</span>
        <span className="sm:hidden">View</span>
        <ChevronDown className={cn("h-3.5 w-3.5 text-quiet transition", open && "rotate-180")} />
      </button>
      {open && (
        <div className="anim-pop absolute left-0 top-12 z-50 w-60 overflow-hidden rounded-(--radius-lg) border border-edge bg-surface p-2 shadow-xl">
          <p className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wider text-quiet">View as</p>
          {options.map((o) => {
            const active = o.key === view;
            return (
              <button
                key={o.key}
                onClick={() => {
                  setOpen(false);
                  if (o.key !== view) onChange(o.key);
                }}
                className={cn(
                  "tap flex w-full items-center gap-3 rounded-(--radius-sm) px-3 py-2.5 text-left transition",
                  active ? "tint" : "hover:bg-mist/60"
                )}
              >
                <span className="text-quiet">{o.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{o.label}</span>
                  <span className="block text-[11px] text-faint">{o.sub}</span>
                </span>
                {active && <Check className="h-4 w-4 shrink-0" />}
              </button>
            );
          })}
          <p className="border-t border-edge px-3 pb-2 pt-2.5 text-[11px] text-faint">
            Switch to customer view to test browsing and checkout.
          </p>
        </div>
      )}
    </div>
  );
}

