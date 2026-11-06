"use client";

import { useState } from "react";
import { Clock, ChevronDown, ChevronUp } from "lucide-react";
import { Card, Badge } from "@/components/ui";
import { cn } from "@/lib/utils";

interface DayHour {
  day: string;
  open: string;
  close: string;
  isClosed: boolean;
}

interface OperatingHoursProps {
  hours: DayHour[];
  isOpen: boolean;
  nextOpen?: string;
}

export function OperatingHours({ hours, isOpen, nextOpen }: OperatingHoursProps) {
  if (hours.length === 0) return null;

  const today = new Date().toLocaleDateString("en-US", { weekday: "long" });
  const todayHours = hours.find((h) => h.day.toLowerCase() === today.toLowerCase());
  const [expanded, setExpanded] = useState(false);

  return (
    <section className="mt-6">
      <Card className="p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Clock className="h-5 w-5" style={{ color: "var(--km-primary)" }} />
            <h3 className="font-display text-base font-extrabold">Operating hours</h3>
          </div>
          <Badge tone={isOpen ? "positive" : "danger"}>
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                isOpen ? "anim-pulse-soft bg-emerald-500" : "bg-rose-500"
              )}
            />
            {isOpen ? "Open now" : "Closed"}
          </Badge>
        </div>

        {/* Today row — always visible */}
        <div className="rounded-(--radius-md) border border-edge p-3 mb-4">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold">{today}</span>
            <span className="font-bold">
              {todayHours?.isClosed ? (
                <span className="text-rose-600 dark:text-rose-400">Closed</span>
              ) : todayHours ? (
                <span>{todayHours.open} - {todayHours.close}</span>
              ) : (
                <span className="text-quiet">Hours not set</span>
              )}
            </span>
          </div>
        </div>

        {!isOpen && nextOpen && (
          <p className="mt-0 mb-3 text-sm text-quiet">
            Opens again at <span className="font-semibold">{nextOpen}</span>
          </p>
        )}

        {/* Collapsible full week */}
        <button
          onClick={() => setExpanded((prev) => !prev)}
          className="flex items-center justify-between text-sm font-semibold transition"
        >
          <span>{expanded ? "Show less" : "See full week"}</span>
          {expanded ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </button>

        {expanded && (
          <div className="mt-3 pt-3 border-t border-edge space-y-2">
            {hours.map((day) => {
              const isToday = day.day.toLowerCase() === today.toLowerCase();
              return (
                <div
                  key={day.day}
                  className={cn(
                    "flex items-center justify-between text-sm",
                    isToday ? "font-semibold" : "text-quiet"
                  )}
                >
                  <span>{day.day}</span>
                  {day.isClosed ? (
                    <span className="text-rose-600 dark:text-rose-400">Closed</span>
                  ) : (
                    <span>
                      {day.open} - {day.close}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </section>
  );
}
