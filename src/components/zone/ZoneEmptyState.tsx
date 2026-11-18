import type { ReactNode } from "react";
import { MapPin } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Empty-but-intentional state for a zone that has no data in a section yet.
 * Keeps the section's rhythm and styling instead of letting the homepage
 * suddenly look broken.
 */
export function ZoneEmptyState({
  zoneName,
  title,
  sub,
  icon,
  action,
  className,
}: {
  zoneName: string;
  title: string;
  sub: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-(--radius-xl) border border-line bg-surface px-6 py-10 text-center md:px-10 md:py-12",
        className
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(60% 120% at 50% 0%, color-mix(in srgb, var(--km-primary) 10%, transparent), transparent 62%)",
        }}
      />
      <div className="relative flex flex-col items-center gap-3">
        <span className="flex h-14 w-14 items-center justify-center rounded-full tint">
          {icon ?? <MapPin className="h-6 w-6" />}
        </span>
        <p className="eyebrow">Coming to {zoneName}</p>
        <p className="font-display text-lg font-extrabold tracking-tight">{title}</p>
        <p className="max-w-md text-sm leading-relaxed text-quiet">{sub}</p>
        {action && <div className="mt-2">{action}</div>}
      </div>
    </div>
  );
}
