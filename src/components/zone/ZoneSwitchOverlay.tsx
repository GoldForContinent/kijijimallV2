"use client";

import { Loader2, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A light, non-alarming veil shown while the server re-fetches the selected
 * zone. It stays up for a short minimum so fast refreshes still read as an
 * intentional "loading your area" moment instead of a flicker.
 */
export function ZoneSwitchOverlay({ show, zoneName }: { show: boolean; zoneName: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-hidden={!show}
      className={cn(
        "fixed inset-0 z-[100] flex items-center justify-center px-4 transition-opacity duration-200",
        show ? "opacity-100" : "pointer-events-none invisible opacity-0"
      )}
    >
      <div className="absolute inset-0 bg-ink/45 backdrop-blur-[3px]" />
      <div className="relative w-full max-w-xs rounded-(--radius-xl) border border-white/15 bg-surface/95 p-6 text-center shadow-2xl">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full tint">
          <Loader2 className="h-5 w-5 animate-spin" style={{ color: "var(--km-primary)" }} />
        </span>
        <p className="eyebrow mt-4 flex items-center justify-center gap-1.5">
          <MapPin className="h-3.5 w-3.5" /> Switching zone
        </p>
        <p className="font-display mt-1 text-lg font-extrabold">{zoneName}</p>
        <p className="mt-1.5 text-sm leading-relaxed text-quiet">
          Loading the right stores, deals and neighbours for this area…
        </p>
      </div>
    </div>
  );
}
