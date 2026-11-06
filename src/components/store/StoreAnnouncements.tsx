"use client";

import { useState } from "react";
import { X, Megaphone, Info, AlertCircle, CheckCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface Announcement {
  id: number;
  title: string;
  message: string;
  priority: number;
  createdAt: string;
}

interface StoreAnnouncementsProps {
  announcements: Announcement[];
  storeName: string;
}

export function StoreAnnouncements({ announcements, storeName }: StoreAnnouncementsProps) {
  const [dismissed, setDismissed] = useState<Set<number>>(new Set());

  if (announcements.length === 0) return null;

  const activeAnnouncements = announcements.filter((a) => !dismissed.has(a.id));

  if (activeAnnouncements.length === 0) return null;

  const dismiss = (id: number) => {
    setDismissed((prev) => new Set([...prev, id]));
  };

  return (
    <section className="mt-6 space-y-3">
      {activeAnnouncements.map((announcement) => {
        const isHighPriority = announcement.priority >= 3;
        const icon = isHighPriority ? <AlertCircle className="h-5 w-5" /> : <Megaphone className="h-5 w-5" />;

        return (
          <div
            key={announcement.id}
            className={cn(
              "relative flex items-start gap-3 rounded-(--radius-lg) p-4",
              isHighPriority
                ? "bg-amber-50 border border-amber-200 dark:bg-amber-500/10 dark:border-amber-500/30"
                : "bg-mist/50 border border-edge"
            )}
          >
            <div
              className={cn(
                "mt-0.5 shrink-0",
                isHighPriority ? "text-amber-600 dark:text-amber-400" : "text-(--km-primary)"
              )}
            >
              {icon}
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="font-display text-sm font-extrabold">{announcement.title}</h4>
              <p className="mt-1 text-sm leading-relaxed text-quiet">{announcement.message}</p>
              <p className="mt-2 text-[11px] text-faint">
                {new Date(announcement.createdAt).toLocaleDateString("en-KE", {
                  month: "short",
                  day: "numeric",
                })}
              </p>
            </div>
            <button
              onClick={() => dismiss(announcement.id)}
              className="tap shrink-0 text-quiet transition hover:text-body"
              aria-label="Dismiss"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </section>
  );
}
