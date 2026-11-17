"use client";

import { useEffect, useState } from "react";
import { Badge, Button, Card, Field, Notice, inputCls } from "@/components/ui";
import { isAdultDob, isValidEmail } from "@/lib/identity";
import { Mail, Phone, ShieldCheck, User2 } from "lucide-react";
import type { ProfileUser } from "../accountTypes";

type ThemeMode = "light" | "dark" | "auto";
type Language = "en" | "sw";

/* km_theme is shared with ThemeToggle and the pre-paint script in layout.tsx,
   so the preference set here takes effect everywhere on the next paint. */
const THEME_KEY = "km_theme";
const LANG_KEY = "km_lang";

function savedTheme(): ThemeMode {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    if (raw === "light" || raw === "dark") return raw;
  } catch {
    /* storage blocked — fall through to system preference */
  }
  return "auto";
}

function savedLanguage(): Language {
  try {
    const raw = localStorage.getItem(LANG_KEY);
    if (raw === "en" || raw === "sw") return raw;
  } catch {
    /* ignore */
  }
  return "en";
}

function applyTheme(mode: ThemeMode) {
  const dark =
    mode === "dark" ||
    (mode === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

/** Settings panel - theme, language, and account overview. */
export function SettingsPanel({ user }: { user: ProfileUser }) {
  const [theme, setTheme] = useState<ThemeMode>("auto");
  const [language, setLanguage] = useState<Language>("en");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  /* Read storage after mount only: the server render has no localStorage. */
  useEffect(() => {
    setTheme(savedTheme());
    setLanguage(savedLanguage());
  }, []);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const adult = !!user.dateOfBirth && isAdultDob(user.dateOfBirth);
  const emailOk = !user.email || isValidEmail(user.email);
  const phoneOk = user.phone.replace(/\D/g, "").length >= 10;

  const save = () => {
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      if (theme === "auto") localStorage.removeItem(THEME_KEY);
      else localStorage.setItem(THEME_KEY, theme);
      localStorage.setItem(LANG_KEY, language);
      applyTheme(theme);
      setSaved(true);
    } catch {
      setError("Could not save your preferences in this browser. Check your privacy settings and try again.");
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    try {
      localStorage.removeItem(THEME_KEY);
      localStorage.removeItem(LANG_KEY);
    } catch {
      /* ignore */
    }
    setTheme("auto");
    setLanguage("en");
    setSaved(false);
    setError(null);
  };

  return (
    <Card className="p-6 md:p-7">
      <div className="flex flex-wrap items-center gap-4">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full tint-brand font-display text-xl font-extrabold">
          {(user.name || "").trim().charAt(0).toUpperCase() || <User2 className="h-7 w-7" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="eyebrow">{user.role === "admin" ? "Super admin" : user.role}</p>
          <h2 className="font-display truncate text-xl font-extrabold">{user.name || "unnamed"}</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge tone={adult ? "positive" : "warn"}>
              <ShieldCheck className="h-3 w-3" /> {adult ? "18+ verified" : "Age check pending"}
            </Badge>
            <Badge tone={emailOk ? "neutral" : "warn"}>
              <Mail className="h-3 w-3" /> {user.email || "Email not set"}
            </Badge>
            <Badge tone={phoneOk ? "neutral" : "warn"}>
              <Phone className="h-3 w-3" /> {user.phone || "Phone not set"}
            </Badge>
          </div>
        </div>
      </div>

      <div className="mt-6 space-y-4 border-t border-edge pt-6">
        {error && <Notice icon={<ShieldCheck className="h-4 w-4" />}>{error}</Notice>}
        {saved && <Notice icon={<ShieldCheck className="h-4 w-4" />}>Saved</Notice>}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          className="space-y-5"
        >
          <Field label="Theme">
            <select
              className={inputCls}
              value={theme}
              onChange={(e) => setTheme(e.target.value as ThemeMode)}
            >
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="auto">Auto (system)</option>
            </select>
          </Field>

          <Field label="Language">
            <select
              className={inputCls}
              value={language}
              onChange={(e) => setLanguage(e.target.value as Language)}
            >
              <option value="en">English</option>
              <option value="sw">Swahili</option>
            </select>
          </Field>

          <div className="flex justify-end gap-2">
            <Button type="submit" disabled={busy}>Save changes</Button>
            <Button type="button" onClick={reset} variant="ghost">Reset</Button>
          </div>
        </form>
      </div>
    </Card>
  );
}
