import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Ink hero used on every browsing page. It carries the homepage's warm radial
 * wash, paper grain and cream-on-ink typography so inner pages feel like the
 * same shop, not a different template.
 */

export interface PageHeroCrumb {
  label: string;
  href?: string;
}

export interface PageHeroMeta {
  icon?: ReactNode;
  label: string;
}

export function PageHero({
  eyebrow,
  title,
  sub,
  icon,
  action,
  meta,
  crumbs,
  className,
  size = "md",
}: {
  eyebrow?: string;
  title: string;
  sub?: string;
  icon?: ReactNode;
  action?: ReactNode;
  meta?: PageHeroMeta[];
  crumbs?: PageHeroCrumb[];
  className?: string;
  size?: "sm" | "md";
}) {
  return (
    <section
      className={cn(
        "relative overflow-hidden rounded-(--radius-xl) bg-ink text-white",
        size === "sm" ? "px-4 py-4 md:px-6 md:py-5" : "px-4 py-6 md:px-9 md:py-8",
        className
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(80% 140% at 0% 0%, color-mix(in srgb, var(--km-accent) 30%, transparent), transparent 58%), radial-gradient(70% 120% at 100% 100%, color-mix(in srgb, var(--km-primary) 24%, transparent), transparent 55%)",
        }}
      />
      <div aria-hidden className="hero-grain pointer-events-none absolute inset-0" />
      <div className="relative">
        {crumbs && crumbs.length > 0 && (
          <nav
            aria-label="Breadcrumb"
            className="mb-3 flex flex-wrap items-center gap-1 text-[11px] font-bold text-white/55"
          >
            {crumbs.map((crumb, index) => {
              const last = index === crumbs.length - 1;
              return (
                <span key={`${crumb.label}-${index}`} className="flex items-center gap-1">
                  {index > 0 && <ChevronRight className="h-3 w-3 text-white/35" />}
                  {last || !crumb.href ? (
                    <span className={last ? "text-white/85" : undefined}>{crumb.label}</span>
                  ) : (
                    <Link href={crumb.href} className="tap transition hover:text-white">
                      {crumb.label}
                    </Link>
                  )}
                </span>
              );
            })}
          </nav>
        )}

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0 max-w-2xl">
            {eyebrow && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-white/80 ring-1 ring-inset ring-white/15 backdrop-blur-sm">
                {icon && <span style={{ color: "var(--km-accent)" }}>{icon}</span>}
                {eyebrow}
              </span>
            )}
            <h1
              className={cn(
                "font-display mt-2 font-extrabold leading-[1.12] tracking-tight",
                size === "sm" ? "text-2xl md:text-3xl" : "text-2xl md:text-4xl"
              )}
            >
              {title}
            </h1>
            {sub && (
              <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-white/60 md:text-sm">
                {sub}
              </p>
            )}
            {meta && meta.length > 0 && (
              <div className="mt-3.5 flex flex-wrap gap-1.5">
                {meta.map((item, index) => (
                  <span
                    key={`${item.label}-${index}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white/80 ring-1 ring-inset ring-white/15"
                  >
                    {item.icon && <span style={{ color: "var(--km-accent)" }}>{item.icon}</span>}
                    {item.label}
                  </span>
                ))}
              </div>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      </div>
    </section>
  );
}
