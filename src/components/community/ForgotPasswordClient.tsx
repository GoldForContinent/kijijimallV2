"use client";

import { useState } from "react";
import Link from "next/link";
import { AtSign, CheckCircle2, Loader2, MailCheck } from "lucide-react";
import { Button, Field, Notice } from "@/components/ui";

export function ForgotPasswordClient() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error ?? "Could not send the reset email. Try again shortly.");
        return;
      }
      setSent(true);
    } catch {
      setError("Network problem. Check your connection and try again.");
    } finally {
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
            {sent ? <MailCheck className="h-6 w-6" /> : <AtSign className="h-6 w-6" />}
          </span>
          <h1 className="font-display mt-4 text-2xl font-extrabold tracking-tight">
            {sent ? "Check your email" : "Reset your password"}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-quiet">
            {sent
              ? "If that address has an account, a reset link is on its way. Open it on this device and choose a new password."
              : "Enter the email address on your account and we will send a link to choose a new password."}
          </p>
        </div>

        {sent ? (
          <div className="mt-6 space-y-4">
            <Notice icon={<CheckCircle2 className="h-4 w-4" />} tone="brand">
              The link can take a minute to arrive. Check spam if you do not see it.
            </Notice>
            <Link
              href="/login"
              className="flex w-full items-center justify-center rounded-full border border-edge px-5 py-3 text-sm font-bold text-body transition hover:bg-mist/60"
            >
              Back to sign in
            </Link>
          </div>
        ) : (
          <form className="mt-6 space-y-4" onSubmit={submit}>
            <Field label="Email address">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full rounded-(--radius-sm) border border-edge bg-surface2 px-4 py-3 text-sm outline-none transition focus:border-(--km-primary) focus:bg-surface"
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </Field>
            {error && <Notice icon={<MailCheck className="h-4 w-4" />}>{error}</Notice>}
            <Button type="submit" size="lg" full disabled={busy || !email.trim()}>
              {busy ? (
                <>
                  <Loader2 className="anim-spin h-4 w-4" /> Sending…
                </>
              ) : (
                "Send reset link"
              )}
            </Button>
            <p className="text-center text-xs text-quiet">
              Remembered it?{" "}
              <Link href="/login" className="font-bold" style={{ color: "var(--km-accent)" }}>
                Sign in
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
