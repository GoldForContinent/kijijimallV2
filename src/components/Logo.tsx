import { cn } from "@/lib/utils";

export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" className={cn("shrink-0", className)} aria-hidden>
      <rect width="512" height="512" rx="128" fill="#0E1512" />
      <path
        d="M166 128v256h52V268l98 116h68l-110-128 106-128h-66l-96 112V128z"
        fill="var(--km-primary)"
      />
      <circle cx="386" cy="150" r="26" fill="var(--km-accent)" />
    </svg>
  );
}

export function Logo({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className="h-9 w-9" />
      <span
        className={cn("font-display text-lg tracking-tight", light ? "text-white" : "text-body")}
        style={{ fontWeight: 800 }}
      >
        Kijiji<span style={{ color: "var(--km-primary)" }}>Mall</span>
      </span>
    </span>
  );
}
