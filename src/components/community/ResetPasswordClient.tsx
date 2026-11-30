"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { Button, Field, Notice } from "@/components/ui";

export function ResetPasswordClient({ email }: { email: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ready = password.length >= 8 && password === confirm;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword: password }),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error ?? "Could not save the new password.");
        setBusy(false);
        return;
      }
      router.push("/login?reset=1");
      router.refresh();
    } catch {
      setError("Network problem. Check your connection and try again.");
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-(--radius-xl) border border-edge bg-surface p-8 shadow-xl">
        <div className="flex flex-col items-center text-center">
          <span
            className="flex h-12 w-12 items-center justify-center rounded-full text-white shadow-sm"
            style={{ background: "var(--km-primary)" }}
          >
            <KeyRound className="h-6 w-6" />
          </span>
          <h1 className="font-display mt-4 text-2xl font-extrabold tracking-tight">
            Choose a new password
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-quiet">
            Signing in as <span className="font-bold text-body">{email}</span>. Use at least 8
            characters and avoid a password you use anywhere else.
          </p>
        </div>

        <form className="mt-6 space-y-4" onSubmit={submit}>
          <Field label="New password">
            <div className="relative">
              <input
                type={show ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 w-full rounded-(--radius-sm) border border-edge bg-surface2 px-4 py-3 pr-12 text-sm outline-none transition focus:border-(--km-primary) focus:bg-surface"
                placeholder="At least 8 characters"
                autoComplete="new-password"
                required
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                className="tap absolute right-4 top-1/2 -translate-y-1/2 text-faint transition hover:text-body"
                aria-label={show ? "Hide passwords" : "Show passwords"}
              >
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </Field>

          <Field label="Confirm new password">
            <input
              type={show ? "text" : "password"}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="mt-1.5 w-full rounded-(--radius-sm) border border-edge bg-surface2 px-4 py-3 text-sm outline-none transition focus:border-(--km-primary) focus:bg-surface"
              placeholder="Type it again"
              autoComplete="new-password"
              required
            />
            {confirm && confirm !== password && (
              <p className="mt-1 text-[10px] text-rose-600 dark:text-rose-400">
                Passwords don&apos;t match.
              </p>
            )}
          </Field>

          {error && <Notice icon={<ShieldCheck className="h-4 w-4" />}>{error}</Notice>}

          <Button type="submit" size="lg" full disabled={busy || !ready}>
            {busy ? (
              <>
                <Loader2 className="anim-spin h-4 w-4" /> Saving…
              </>
            ) : (
              "Save new password"
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
