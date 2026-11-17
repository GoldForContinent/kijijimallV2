"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";

/* Keeps a signed-in session alive while the user is active, and signs them out
   after the inactivity window (30 min by default, 10 min for admins, or the
   cookie lifetime when "remember me" is on for non-admins). */
export function SessionGuard({ inactivityMs }: { inactivityMs: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const lastActive = useRef(0);
  const touching = useRef(false);

  useEffect(() => {
    if (!inactivityMs || inactivityMs <= 0) return;
    lastActive.current = Date.now();

    const markActive = () => {
      lastActive.current = Date.now();
    };
    const events: (keyof WindowEventMap)[] = ["mousemove", "mousedown", "keydown", "touchstart", "scroll"];
    events.forEach((e) => window.addEventListener(e, markActive, { passive: true }));

    const touch = async () => {
      if (touching.current) return;
      // Only slide the server cookie if there has been recent activity.
      if (Date.now() - lastActive.current > 60_000) return;
      touching.current = true;
      try {
        const res = await fetch("/api/session", { cache: "no-store" });
        if (res.status === 401) {
          const next = encodeURIComponent(pathname || "/");
          router.push(`/login?next=${next}`);
          router.refresh();
          return;
        }
        if (res.ok) {
          const data = (await res.json().catch(() => null)) as
            | { ok?: boolean; data?: { mustChangePassword?: boolean } }
            | null;
          const onSecurityPage =
            pathname === "/account" && window.location.search.includes("tab=security");
          if (data?.ok && data.data?.mustChangePassword && !onSecurityPage) {
            router.push("/account?tab=security");
            router.refresh();
          }
        }
      } catch {
        /* network hiccup - don't sign out locally */
      } finally {
        touching.current = false;
      }
    };

    const checkIdle = () => {
      if (Date.now() - lastActive.current >= inactivityMs) {
        // Let the server expire/clear it, then send to login.
        touch().finally(() => {
          const next = encodeURIComponent(pathname || "/");
          router.push(`/login?next=${next}`);
          router.refresh();
        });
      }
    };

    // Slide the cookie periodically while active, and enforce idle logout.
    const touchTimer = window.setInterval(touch, 60_000);
    const idleTimer = window.setInterval(checkIdle, 15_000);
    // Initial touch to migrate legacy cookies and sync state.
    touch();

    return () => {
      events.forEach((e) => window.removeEventListener(e, markActive));
      window.clearInterval(touchTimer);
      window.clearInterval(idleTimer);
    };
  }, [inactivityMs, pathname, router]);

  return null;
}
