import { cn } from "@/lib/utils";

export function LogoMark({
  className = "h-12 w-12",
  light = false,
}: {
  className?: string;
  light?: boolean;
}) {
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[0.28em]",
        className,
      )}
    >
      {/* Transparent mark for light surfaces; white-backed mark for dark surfaces. */}
      {!light && (
        <img
          src="/icons/patakaribu-mark.png"
          alt=""
          className="absolute inset-0 h-full w-full object-contain dark:hidden"
        />
      )}
      <img
        src="/icons/patakaribu-mark-white.png"
        alt=""
        className={cn(
          "absolute inset-0 h-full w-full object-contain",
          light ? "block" : "hidden dark:block",
        )}
      />
    </span>
  );
}

export function Logo({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className="h-11 w-11 md:h-12 md:w-12" light={light} />
      <span
        className={cn("font-display text-xl tracking-tight", light ? "text-white" : "text-body")}
        style={{ fontWeight: 800 }}
      >
        Pata
        <span style={{ color: light ? "rgba(255,255,255,0.78)" : "var(--km-primary)" }}>Karibu</span>
      </span>
    </span>
  );
}
