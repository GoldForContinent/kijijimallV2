"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

type Mode = "light" | "dark";

const KEY = "km_theme";

/**
 * Theme toggle. The initial class is applied before paint by an inline
 * script in <head> (see layout.tsx) so there is no flash of the wrong theme.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const [mode, setMode] = useState<Mode>("light");

  // Read the class the pre-paint script applied. Must happen after mount so
  // server rendering never touches `document`.
  useEffect(() => {
    const toggle = () => setMode(document.documentElement.classList.contains("dark") ? "dark" : "light");
    setMode(document.documentElement.classList.contains("dark") ? "dark" : "light");
    const listener = () => toggle();
    window.addEventListener("orientationchange", listener);
    window.addEventListener("resize", listener);
    return () => {
      window.removeEventListener("orientationchange", listener);
      window.removeEventListener("resize", listener);
    };
  }, []);

  const toggle = () => {
    const next: Mode = mode === "dark" ? "light" : "dark";
    setMode(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* ignore */
    }
  };

  return (
    <button
      onClick={toggle}
      className={cn(
        "tap flex h-9 w-9 items-center justify-center rounded-full border border-edge bg-surface text-body/70 transition hover:text-body md:h-11 md:w-11",
        className
      )}
      aria-label={`Switch to ${mode === "dark" ? "light" : "dark"} mode`}
      title={`Switch to ${mode === "dark" ? "light" : "dark"} mode`}
    >
      {mode === "dark" ? (
        <Sun className="h-4 w-4 md:h-[18px] md:w-[18px]" />
      ) : (
        <Moon className="h-4 w-4 md:h-[18px] md:w-[18px]" />
      )}
    </button>
  );
}

/** Runs before paint to avoid a flash of the wrong theme. */
export const themeScript = `(function(){try{var m=localStorage.getItem("${KEY}");if(!m){m=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}if(m==="dark"){document.documentElement.classList.add("dark")}}catch(e){}})();`;
