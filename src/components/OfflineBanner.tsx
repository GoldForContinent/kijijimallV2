"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

/** Offline indicator — only shown while the browser reports no connection. */
export function OfflineBanner() {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  if (online) return null;

  return (
    <div className="anim-slide-up fixed inset-x-0 top-4 z-[100] flex justify-center px-4" role="status" aria-live="polite">
      <p className="flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-xs font-extrabold text-white shadow-xl">
        <WifiOff className="h-4 w-4" />You&apos;re offline &mdash; browsing saved items still works, orders will send when you&apos;re back.
      </p>
    </div>
  );
}
