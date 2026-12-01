import Link from "next/link";
import { resolveCategoryIcon } from "@/lib/category-icons";
import { categoryHref } from "@/lib/marketplace-taxonomy-core";
import type { MarketplaceCategoryRow } from "@/lib/marketplace-taxonomy-core";
import { cn } from "@/lib/utils";

/**
 * The category ribbon used at the top of the marketplace and on every category
 * page. All main categories stay visible, Jiji style, instead of hiding inside a
 * horizontal scroller. Icons come from the admin-managed category record.
 */

const TONES = [
  {
    background: "color-mix(in srgb, var(--km-primary) 13%, var(--km-surface))",
    color: "color-mix(in srgb, var(--km-primary) 88%, var(--km-body))",
  },
  {
    background: "color-mix(in srgb, var(--km-accent) 14%, var(--km-surface))",
    color: "color-mix(in srgb, var(--km-accent) 86%, var(--km-body))",
  },
  {
    background: "color-mix(in srgb, var(--km-ink) 9%, var(--km-surface))",
    color: "color-mix(in srgb, var(--km-ink) 82%, var(--km-body))",
  },
];

export function CategoryIcon({
  value,
  className,
}: {
  value?: string | null;
  className?: string;
}) {
  const resolved = resolveCategoryIcon(value);

  if (resolved.type === "emoji") {
    return (
      <span className={cn("leading-none", className)} aria-hidden>
        {resolved.emoji}
      </span>
    );
  }

  const { Icon } = resolved;
  return <Icon className={className} strokeWidth={1.9} aria-hidden />;
}

export function CategoryGrid({
  categories,
  parentPath = [],
  className,
  labelClassName,
}: {
  categories: MarketplaceCategoryRow[];
  /** Slug path to the parent, so child categories link to their own page. */
  parentPath?: string[];
  className?: string;
  labelClassName?: string;
}) {
  if (categories.length === 0) return null;

  return (
    <div
      className={cn(
        "grid grid-cols-4 gap-2 sm:grid-cols-6 sm:gap-2.5 lg:grid-cols-8",
        className
      )}
    >
      {categories.map((category, index) => {
        const tone = TONES[index % TONES.length];
        return (
          <Link
            key={category.id}
            href={categoryHref([...parentPath, category.slug])}
            className="tap group flex flex-col items-center gap-2 rounded-(--radius-md) border border-edge/80 bg-surface/60 px-1.5 py-3 text-center transition duration-300 hover:-translate-y-0.5 hover:border-(--km-primary)/35 hover:bg-surface hover:shadow-md"
          >
            <span
              className="flex h-11 w-11 items-center justify-center rounded-[0.95rem] transition duration-300 group-hover:scale-105"
              style={{
                background: tone.background,
                color: tone.color,
                boxShadow: "inset 0 1px 0 rgb(255 255 255 / 0.45)",
              }}
            >
              <CategoryIcon value={category.icon} className="h-5 w-5" />
            </span>
            <span
              className={cn(
                "line-clamp-2 text-[11px] font-extrabold leading-tight text-body",
                labelClassName
              )}
            >
              {category.name}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
