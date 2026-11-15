import type React from "react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui";

export function RiderTile({
  icon,
  label,
  value,
  sub,
  hot,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  hot?: boolean;
}) {
  return (
    <Card className={cn("p-3", hot && "border-amber-200 bg-amber-50/40 dark:border-amber-500/20 dark:bg-amber-500/5")}>
      <div className="flex items-center gap-2">
        <span
          className={cn(
            "flex h-8 w-8 items-center justify-center rounded-(--radius-sm)",
            hot ? "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300" : "tint"
          )}
        >
          {icon}
        </span>
        <div>
          <p className="price text-base font-extrabold leading-none">{value}</p>
          <p className="text-[10px] font-bold text-quiet">{label}</p>
          <p className="text-[9px] text-faint">{sub}</p>
        </div>
      </div>
    </Card>
  );
}
