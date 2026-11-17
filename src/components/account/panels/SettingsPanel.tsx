"use client";

import { useEffect, useState } from "react";
import { Badge, Button, Card, Field, Notice, inputCls } from "@/components/ui";
import { cn } from "@/lib/utils";
import { formatDob, isAdultDob, isValidEmail, maxDobForAdult, SEX_OPTIONS } from "@/lib/identity";
import { useCart } from "@/components/cart/CartContext";
import { useWishlist } from "@/components/wishlist/WishlistContext";
import { User2, ShieldCheck, Mail, Phone, Settings as SettingsIcon } from "lucide-react";
import type { ProfileUser } from "../accountTypes";

/** Settings panel – theme, language, and account security. */
export function SettingsPanel({ user }: { user: ProfileUser }) {
  const router = useRouter();

  // initialise from localStorage so the UI already matches the saved preference
  const [theme, setTheme] = useState<"light" | "dark" | "auto">(
    (() => {
      try {
        const saved = localStorage.getItem("km_theme_pref");
        if (saved === "light" || saved === "dark" || saved === "auto") return saved;
      } catch {
        /* ignore */
      }
      return "auto";
    })()
  );

  // initialise from localStorage
  const [language, setLanguage] = useState<"en" | "sw">(
    (() => {
      try {
        const saved = localStorage.getItem("km_lang");
        if (saved === "en" || saved === "sw") return saved;
      } catch {
        /* ignore */
      }
      return "en";
    })()
  );

  const adult = user.dateOfBirth !== "" && isAdultDob(user.dateOfBirth);
  const emailOk = user.email === "" || isValidEmail(user.email);
  const strippedPhone = user.phone.replace(/\D/g, "");
  const phoneOk = strippedPhone.length >= 10;

  const save = async () => {
    setBusy(true);
    try {
      // persist preferences
      const nextTheme = theme === "auto" ? (await new Promise<string>((res) =>
        window.matchMedia("(prefers-color-scheme: dark)").matches ? res("dark") : res("light")
      )) : theme;
      localStorage.setItem("km_theme_pref", nextTheme);
      setTheme(nextTheme);

      localStorage.setItem("km_lang", language);
      setLanguage(language);

      setBusy(false);
    } catch {
      setError("Network problem – check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    localStorage.removeItem("km_theme_pref");
    localStorage.removeItem("km_lang");
    setTheme("auto");
    setLanguage("en");
  };

  return (
    <Card className="p-6 md:p-7">
      <div className="flex flex-wrap items-center gap-4">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full tint-brand font-display text-xl font-extrabold">
          {(user.name || user.name).trim().charAt(0).toUpperCase() || <User2 className="h-7 w-7" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="eyebrow">{user.role === "admin" ? "Super admin" : user.role}</p>
          <h2 className="font-display truncate text-xl font-extrabold">{user.name || "unnamed"}</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge tone={adult ? "positive" : "warn"}>
              <ShieldCheck className="h-3 w-3" /> {adult ? "18+ verified" : "Age check pending"}
            </Badge>
            <Badge tone="neutral">
              <Mail className="h-3 w-3" /> {user.email || "Email not set"}
            </Badge>
            <Badge tone="neutral">
              <Phone className="h-3 w-3" /> {user.phone || "Phone not set"}
            </Badge>
          </div>
        </div>
        <div className="mt-6 space-y-5 border-t border-edge pt-6">
          {error && (
            <Notice icon={<ShieldCheck className="h-4 w-4" />}>{error}</Notice>
          )}
          {saved && (
            <Notice icon={<ShieldCheck className="h-4 w-4" />}>Saved</Notice>
          )}
          <form onSubmit={save} className="mt-6 space-y-5 border-t border-edge pt-6">
            {/* theme */}
            <div className="mb-3">
              <Field label="Theme">
                <Field.Item>
                  <Field.Label>Appearance</Field.Label>
                  <Field.Control as="select" value={theme} onChange={(e) => setTheme(e.target.value as any)}>
                    <option value="light">Light</option>
                    <option value="dark">Dark</option>
                    <option value="auto">Auto (system)</option>
                  </Field.Control>
                  </Field.Item>
                </Field>
              </div>
              {/* language */}
              <div className="mb-3">
                <Field label="Language">
                  <Field.Item>
                    <Field.Label>Language</Field.Label>
                    <Field.Control as="select" value={language} onChange={(e) => setLanguage(e.target.value as any)}>
                      <option value="en">English</option>
                      <option value="sw">Swahili</option>
                    </Field.Control>
                  </Field.Item>
                </Field>
              </div>
              {/* save/cancel */}
              <div className="flex justify-end">
                <Button type="submit" disabled={busy}>Save changes</Button>{" "}<Button onClick={reset} size="link">Reset</Button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </Card>
  );
}