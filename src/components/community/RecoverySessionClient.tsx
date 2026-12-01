"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, ShieldAlert, ShieldCheck } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

/**
 * Supabase recovery emails use the implicit flow, so the tokens arrive in the
 * URL fragment (which the server never sees). This page validates them, turns
 * them into a cookie session and then hands over to the reset form.
 */
export function RecoverySessionClient({ next }: { next: string }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function finish() {
      const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const accessToken = params.get("access_token");
      const refreshToken = params.get("refresh_token");
      const type = params.get("type");
      const failedLink = Boolean(params.get("error") || params.get("error_code"));

      /* No fragment at all means this is a plain confirmation or reset link
         that arrived without tokens. Send it to the sign-in page, which
         explains a broken verification link, instead of pretending it is a
         password reset. An expired recovery link does carry an error in the
         fragment, so it stays here. */
      if (!accessToken && !refreshToken && !failedLink) {
        if (!cancelled) window.location.replace("/login?error=verification-failed");
        return;
      }

      if (!accessToken || !refreshToken || (type && type !== "recovery")) {
        if (!cancelled) setFailed(true);
        return;
      }

      try {
        const supabase = createSupabaseBrowserClient();
        const { error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (error) throw error;
        if (!cancelled) {
          /* Replace so the tokens disappear from the address bar and history. */
          window.location.replace(next);
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    }

    void finish();
    return () => {
      cancelled = true;
    };
  }, [next]);

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-(--radius-xl) border border-edge bg-surface p-8 text-center shadow-xl">
        {failed ? (
          <>
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
              <ShieldAlert className="h-6 w-6" />
            </span>
            <h1 className="font-display mt-4 text-2xl font-extrabold tracking-tight">
              This link is invalid or has expired
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-quiet">
              Password reset links work once and only for a short time. Request a fresh one from
              the sign-in page.
            </p>
            <div className="mt-6 flex flex-col gap-3">
              <Link
                href="/forgot-password"
                className="inline-flex items-center justify-center rounded-full px-5 py-3 text-sm font-bold text-white"
                style={{ background: "var(--km-primary)" }}
              >
                Request a new link
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center justify-center rounded-full border border-edge px-5 py-3 text-sm font-bold text-body transition hover:bg-mist/60"
              >
                Back to sign in
              </Link>
            </div>
          </>
        ) : (
          <>
            <span
              className="mx-auto flex h-12 w-12 items-center justify-center rounded-full text-white shadow-sm"
              style={{ background: "var(--km-primary)" }}
            >
              <ShieldCheck className="h-6 w-6" />
            </span>
            <h1 className="font-display mt-4 text-2xl font-extrabold tracking-tight">
              Checking your link
            </h1>
            <p className="mt-2 flex items-center justify-center gap-2 text-sm text-quiet">
              <Loader2 className="anim-spin h-4 w-4" /> One moment…
            </p>
          </>
        )}
      </div>
    </div>
  );
}
