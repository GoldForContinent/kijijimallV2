import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/* ==========================================================================
   Shared primitives. One definition per idea — buttons, cards, chips,
   badges, headings, empty states — so no screen re-invents them.
   ========================================================================== */

/* ---------------- Button ---------------- */

type Variant = "primary" | "ink" | "outline" | "ghost" | "accent";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-ink text-white shadow-sm hover:bg-ink2",
  ink: "bg-ink text-white shadow-sm hover:bg-ink2",
  accent: "text-white shadow-sm hover:brightness-105",
  outline:
    "border border-edge bg-surface text-body hover:border-(--km-primary)/40 hover:bg-mist/40",
  ghost: "text-body/80 hover:bg-mist/60",
};

const SIZES: Record<Size, string> = {
  sm: "gap-1.5 rounded-full px-3.5 py-2 text-xs",
  md: "gap-2 rounded-full px-4.5 py-2.5 text-sm",
  lg: "gap-2 rounded-full px-6 py-3.5 text-sm",
};

function variantStyle(variant: Variant) {
  if (variant === "accent") return { background: "var(--km-accent)" };
  return undefined;
}

interface ButtonProps {
  children: ReactNode;
  variant?: Variant;
  size?: Size;
  href?: string;
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
  className?: string;
  full?: boolean;
  ariaLabel?: string;
  style?: CSSProperties;
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  href,
  onClick,
  type = "button",
  disabled,
  className,
  full,
  ariaLabel,
  style,
}: ButtonProps) {
  const cls = cn(
    "tap inline-flex items-center justify-center font-bold whitespace-nowrap transition",
    "disabled:pointer-events-none disabled:opacity-55",
    VARIANTS[variant],
    SIZES[size],
    full && "w-full",
    className
  );
  const bg = variantStyle(variant);
  const merged = style ?? bg;

  if (href) {
    return (
      <Link href={href} className={cls} style={merged} aria-label={ariaLabel}>
        {children}
      </Link>
    );
  }
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={cls}
      style={merged}
      aria-label={ariaLabel}
    >
      {children}
    </button>
  );
}

/* ---------------- Card ---------------- */

export function Card({
  children,
  className,
  hover = false,
  as = "div",
}: {
  children: ReactNode;
  className?: string;
  hover?: boolean;
  as?: "div" | "li" | "article";
}) {
  const Tag = as;
  return <Tag className={cn("card", hover && "card-hover", className)}>{children}</Tag>;
}

export function CardLink({
  children,
  href,
  className,
  hover = true,
}: {
  children: ReactNode;
  href: string;
  className?: string;
  hover?: boolean;
}) {
  return (
    <Link href={href} className={cn("card block overflow-hidden tap", hover && "card-hover", className)}>
      {children}
    </Link>
  );
}

/* ---------------- Chip ---------------- */

export function Chip({
  children,
  active,
  onClick,
  className,
}: {
  children: ReactNode;
  active?: boolean;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "tap shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-xs font-bold transition",
        active
          ? "border-transparent bg-ink text-white shadow-sm"
          : "border-edge bg-surface text-body/70 hover:border-(--km-primary)/40 hover:text-body",
        className
      )}
    >
      {children}
    </button>
  );
}

/* ---------------- Badge ---------------- */

type Tone = "brand" | "accent" | "neutral" | "positive" | "warn" | "danger" | "ink";

const TONES: Record<Tone, string> = {
  brand: "tint-brand",
  accent: "tint-accent",
  neutral: "bg-mist text-quiet",
  positive: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  warn: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  danger: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
  ink: "bg-ink/85 text-white",
};

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold leading-none",
        TONES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

/* Overlay badge that floats on photography */
export function OverlayBadge({
  children,
  className,
  tone = "ink",
}: {
  children: ReactNode;
  className?: string;
  tone?: "ink" | "brand" | "accent";
}) {
  const style =
    tone === "brand"
      ? { background: "var(--km-primary)" }
      : tone === "accent"
        ? { background: "var(--km-accent)" }
        : undefined;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide shadow-sm backdrop-blur-sm",
        tone === "ink" && "bg-ink/80 text-white",
        (tone === "brand" || tone === "accent") && "text-white",
        className
      )}
      style={style}
    >
      {children}
    </span>
  );
}

/* ---------------- SectionHead ---------------- */

export function SectionHead({
  title,
  sub,
  eyebrow,
  action,
  className,
}: {
  title: string;
  sub?: string;
  eyebrow?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-end justify-between gap-4", className)}>
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
        <h2 className="font-display text-xl font-extrabold md:text-2xl">{title}</h2>
        {sub && <p className="mt-1 text-sm text-quiet">{sub}</p>}
      </div>
      {action && <div className="shrink-0 pb-1">{action}</div>}
    </div>
  );
}

/* ---------------- PageHead ---------------- */

export function PageHead({
  title,
  sub,
  eyebrow,
  action,
  className,
}: {
  title: string;
  sub?: string;
  eyebrow?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-4", className)}>
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="font-display text-2xl font-extrabold tracking-tight md:text-3xl">{title}</h1>
        {sub && <p className="mt-1.5 max-w-xl text-sm text-quiet">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

/* ---------------- EmptyState ---------------- */

export function EmptyState({
  icon,
  title,
  sub,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  sub?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-3 rounded-(--radius-lg) border border-dashed border-edge bg-surface px-8 py-12 text-center",
        className
      )}
    >
      {icon && (
        <span className="flex h-14 w-14 items-center justify-center rounded-full tint">{icon}</span>
      )}
      <p className="font-display text-base font-extrabold">{title}</p>
      {sub && <p className="max-w-sm text-sm text-quiet">{sub}</p>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

/* ---------------- Notice ---------------- */

export function Notice({
  icon,
  children,
  tone = "warn",
  className,
}: {
  icon?: ReactNode;
  children: ReactNode;
  tone?: "warn" | "brand";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-(--radius-md) px-4 py-3.5 text-xs leading-relaxed",
        tone === "warn"
          ? "bg-amber-50 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200"
          : "tint",
        className
      )}
    >
      {icon && <span className="mt-0.5 shrink-0">{icon}</span>}
      <p>{children}</p>
    </div>
  );
}

/* ---------------- Field ---------------- */

export const inputCls =
  "mt-1.5 w-full rounded-(--radius-sm) border border-edge bg-surface2 px-4 py-3 text-sm text-body outline-none transition placeholder:text-faint focus:border-(--km-primary) focus:bg-surface";

/* Compact pill input for the horizontally scrollable marketplace filter rail. */
export const chipInputCls =
  "h-9 shrink-0 rounded-full border border-edge bg-surface2 px-3 text-xs text-body outline-none transition placeholder:text-faint focus:border-(--km-primary) focus:bg-surface";

export function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">{label}</span>
      {children}
    </label>
  );
}

/* ---------------- Toast ---------------- */

export function Toast({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[80] flex justify-center px-4 md:bottom-8">
      <div
        className={cn(
          "anim-pop bg-ink px-5 py-3 text-sm font-semibold text-white shadow-xl",
          wide ? "max-w-sm rounded-(--radius-md)" : "rounded-full"
        )}
      >
        {children}
      </div>
    </div>
  );
}

/* ---------------- Skeleton ---------------- */

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "h-4 w-full rounded overflow-hidden bg-gradient-to-r from-mist/50 via-surface/60 to-mist/50 dark:from-mist/15 dark:via-surface/10 dark:to-mist/15 animate-pulse",
        className
      )}
    >
      <span className="sr-only">Loading…</span>
    </div>
  );
}

export function SkeletonCircle({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "h-8 w-8 rounded-full bg-mist dark:bg-mist/20 animate-pulse",
        className
      )}
    >
      <span className="sr-only">Loading…</span>
    </div>
  );
}

export function SkeletonLine({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "h-3 w-full rounded bg-mist dark:bg-mist/20 animate-pulse",
        className
      )}
    >
      <span className="sr-only">Loading…</span>
    </div>
  );
}

export function SkeletonText({ lines = 3, lastWidth = "60%" }: { lines?: number; lastWidth?: string }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: lines }, (_, i) => (
        <SkeletonLine key={i} className={i === lines - 1 ? `w-[${lastWidth}]` : "w-full"} />
      ))}
    </div>
  );
}
