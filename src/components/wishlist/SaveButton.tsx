"use client";

import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";
import { useWishlist, type WishDraft } from "./WishlistContext";

/* ==========================================================================
   SaveButton — the one heart used everywhere (cards, deals, listings, houses).
   Renders as a calm outline by default and fills with the accent hue when
   saved. `overlay` floats it over photography; default sits on a surface.
   ========================================================================== */

export function SaveButton({
  draft,
  className,
  overlay = false,
  size = "md",
}: {
  draft: WishDraft;
  className?: string;
  overlay?: boolean;
  size?: "sm" | "md";
}) {
  const { has, toggle } = useWishlist();
  const saved = has(draft.kind, draft.id);
  const dim = size === "sm" ? "h-8 w-8" : "h-9 w-9";
  const icon = size === "sm" ? "h-4 w-4" : "h-[18px] w-[18px]";

  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(draft);
      }}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${draft.title} from wishlist` : `Save ${draft.title} to wishlist`}
      title={saved ? "Saved to wishlist" : "Save to wishlist"}
      className={cn(
        "tap anim-pop flex shrink-0 items-center justify-center rounded-full transition",
        dim,
        overlay
          ? "bg-ink/45 text-white ring-1 ring-inset ring-white/20 backdrop-blur-md hover:bg-ink/70"
          : "border border-edge bg-surface text-body/55 hover:border-(--km-accent)/50 hover:text-(--km-accent)",
        saved && (overlay ? "!bg-ink/70" : "!border-transparent"),
        className
      )}
      style={saved ? { color: "var(--km-accent)", background: overlay ? undefined : "color-mix(in srgb, var(--km-accent) 12%, var(--km-surface))" } : undefined}
    >
      <Heart className={cn(icon, saved && "fill-current")} />
    </button>
  );
}
