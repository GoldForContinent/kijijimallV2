"use client";

import type React from "react";
import { cn } from "@/lib/utils";

export function Tile({
  label,
  value,
  sub,
  icon,
  hot,
  accent,
}: {
  label: string;
  value: string;
  sub?: string;
  icon?: React.ReactNode;
  hot?: boolean;
  accent?: boolean;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-(--radius-lg) border p-4 shadow-xs",
        hot
          ? "border-amber-200 bg-amber-50 dark:border-amber-500/30 dark:bg-amber-500/10"
          : "border-edge bg-surface"
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-extrabold uppercase tracking-wider text-quiet">{label}</p>
        {icon && (
          <span className={cn("shrink-0", hot ? "text-amber-600 dark:text-amber-300" : "text-faint")} aria-hidden>
            {icon}
          </span>
        )}
      </div>
      <p
        className={cn(
          "price font-display mt-2 text-xl font-extrabold leading-none",
          accent && "text-[color:var(--km-accent)]"
        )}
      >
        {value}
      </p>
      {sub && <p className="mt-1.5 text-[11px] font-semibold text-quiet">{sub}</p>}
    </div>
  );
}

export function PanelHead({
  title,
  sub,
  action,
}: {
  title: string;
  sub?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 className="font-display text-base font-extrabold tracking-tight">{title}</h3>
        {sub && <p className="mt-1 text-xs leading-relaxed text-quiet">{sub}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function Input({
  label,
  value,
  onChange,
  multiline,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  multiline?: boolean;
}) {
  return (
    <label className="block">
      <span className="text-[10px] font-extrabold uppercase tracking-wider text-quiet">{label}</span>
      {multiline ? (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={2} className="admin-in mt-1.5" />
      ) : (
        <input value={value} onChange={(e) => onChange(e.target.value)} className="admin-in mt-1.5" />
      )}
    </label>
  );
}

export function ColorInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex items-center justify-between gap-3">
      <span className="text-[10px] font-extrabold uppercase tracking-wider text-quiet">{label}</span>
      <span className="flex items-center gap-2">
        <span className="price text-xs font-bold text-quiet">{value}</span>
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-12 cursor-pointer rounded-(--radius-xs) border border-edge bg-surface p-1"
        />
      </span>
    </label>
  );
}

export function IconBtn({
  children,
  onClick,
  label,
  disabled,
}: {
  children: React.ReactNode;
  onClick: () => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="tap rounded-(--radius-xs) border border-edge p-1.5 text-quiet transition hover:text-body disabled:opacity-30"
    >
      {children}
    </button>
  );
}

