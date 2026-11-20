import { cn } from "@/lib/utils";

export function LogoMark({
  className = "h-9 w-9",
  light = false,
}: {
  className?: string;
  light?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[0.28em] p-1",
        light ? "bg-white" : "bg-transparent dark:bg-white",
        className,
      )}
    >
      <img src="/icons/patakaribufavicon.png" alt="" className="h-full w-full object-contain" />
    </span>
  );
}

export function Logo({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className="h-10 w-10" light={light} />
      <span
        className={cn("font-display text-lg tracking-tight", light ? "text-white" : "text-body")}
        style={{ fontWeight: 800 }}
      >
        Pata
        <span style={{ color: light ? "rgba(255,255,255,0.78)" : "var(--km-primary)" }}>Karibu</span>
      </span>
    </span>
  );
}
