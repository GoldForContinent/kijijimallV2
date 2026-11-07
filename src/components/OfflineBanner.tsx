"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

/**
 * Offline indicator — shows a pill when the browser goes offline.
 * (Service-worker offline *pages* are deferred; this is the cheap 90%.)
 */
export function OfflineBanner() {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    setOnline(navigator.onLine);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  if (online) return null;

  return (
    <div className="anim-slide-up fixed inset-x-0 top-4 z-[100] flex justify-center px-4" role="status" aria-live="polite">
      <p className="flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-xs font-extrabold text-white shadow-xl">
        <WifiOff className="h-4 w-4" />
        You&apos;re offline — browsing saved items still works, orders will send when you&apos;re back.
      </p>
    </div>
  );
}
