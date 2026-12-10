"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { User2, Store, ShieldCheck, Bike, Home, Loader2, ArrowRight, Sparkles, CheckCircle2, Eye, EyeOff, AtSign, Lock, Mail, Check } from "lucide-react";
import Link from "next/link";
import { Button, Notice } from "@/components/ui";

interface Account {
  id: number;
  name: string;
  phone: string;
  role: string;
  storeName?: string;
}

const ROLE_INFO: Record<string, { title: string; sub: string; icon: React.ReactNode; go: string }> = {
  customer: {
    title: "Customer",
    sub: "Shop, order food, track deliveries, order again",
    icon: <User2 className="h-5 w-5" />,
    go: "/",
  },
  vendor: {
    title: "Vendor",
    sub: "Live orders, products, deals, payouts",
    icon: <Store className="h-5 w-5" />,
    go: "/vendor",
  },
  rider: {
    title: "Rider",
    sub: "Your drop-offs, route, OTP handoff, COD cash",
    icon: <Bike className="h-5 w-5" />,
    go: "/rider",
  },
  admin: {
    title: "Admin",
    sub: "Theme, banners, verification, operations",
    icon: <ShieldCheck className="h-5 w-5" />,
    go: "/admin",
  },
  landlord: {
    title: "Landlord",
    sub: "Your properties, viewings and stay bookings",
    icon: <Home className="h-5 w-5" />,
    go: "/landlord",
  },
};

export function LoginClient({
  accounts,
  initialError = null,
  initialNotice = null,
  mfaPending = null,
}: {
  accounts: Account[];
  initialError?: string | null;
  initialNotice?: string | null;
  mfaPending?: { name: string; email: string } | null;
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<number | null>(null);
  const [showPw, setShowPw] = useState(false);
  const [identifier, setIdentifier] = useState(mfaPending?.email ?? "");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [success, setSuccess] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(initialNotice);
  const [mfaStep, setMfaStep] = useState(Boolean(mfaPending));
  const [mfaName, setMfaName] = useState(mfaPending?.name ?? "");
  const [mfaCode, setMfaCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const [verifyStep, setVerifyStep] = useState(false);
  const [verifyEmail, setVerifyEmail] = useState("");
  const [verifyCode, setVerifyCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);

  const getNext = () => {
    try {
      const raw = new URLSearchParams(window.location.search).get("next");
      if (raw && raw.startsWith("/") && !raw.startsWith("//") && !raw.includes("\\")) return raw;
    } catch {
      /* ignore */
    }
    return null;
  };

  const finish = (role: string, name?: string, targetOverride?: string) => {
    if (name) setSuccess(name);
    const target = targetOverride ?? getNext() ?? ROLE_INFO[role]?.go ?? "/";
    window.setTimeout(() => {
      router.push(target);
      router.refresh();
    }, name ? 900 : 0);
  };

  const submitMfa = async () => {
    if (!mfaCode.trim()) {
      setError(
        useRecovery
          ? "Enter one of your recovery codes."
          : "Enter the 6-digit code from your authenticator app."
      );
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "mfa",
          code: mfaCode.trim(),
          recoveryCode: useRecovery,
          remember,
        }),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error ?? "That code didn't work.");
        setBusy(false);
        return;
      }
      if (json.data?.mfaReset) {
        finish(
          json.data.user.role,
          json.data.user.name,
          "/account?tab=security&mfa=required"
        );
        return;
      }
      finish(json.data.user.role, json.data.user.name);
    } catch {
      setError("Network problem. Check your connection and try again.");
      setBusy(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mfaStep) {
      await submitMfa();
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "login", identifier, password, remember }),
      });
      const json = await res.json();
      if (!json.ok) {
        if (json.code === "email_not_confirmed") {
          const email = identifier.includes("@") ? identifier.trim().toLowerCase() : "";
          setVerifyEmail(email);
          setVerifyStep(true);
          setVerifyCode("");
          setResent(false);
          setNotice(json.error ?? "Confirm your email first. Enter the code we sent you.");
          setError(null);
          setBusy(false);
          return;
        }
        setError(json.error ?? "Could not sign you in.");
        setBusy(false);
        return;
      }
      if (json.data?.mfaRequired) {
        setMfaStep(true);
        setMfaName(json.data.name ?? "");
        setMfaCode("");
        setUseRecovery(false);
        setPassword("");
        setError(null);
        setNotice("Enter the code from your authenticator app to finish signing in.");
        setBusy(false);
        return;
      }
      finish(json.data.user.role, json.data.user.name);
    } catch {
      setError("Network problem. Check your connection and try again.");
      setBusy(false);
    }
  };

  async function submitVerifyCode() {
    const email = verifyEmail.trim().toLowerCase();
    const token = verifyCode.replace(/\s+/g, "").trim();
    if (!email || !email.includes("@")) {
      setError("Enter the email address you signed up with.");
      return;
    }
    if (!/^\d{6,8}$/.test(token)) {
      setError("Enter the 6-digit code from your email.");
      return;
    }
    setVerifying(true);
    setError(null);
    try {
      const res = await fetch("/api/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, token, next: getNext() ?? undefined }),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error ?? "That code didn't work. Try again.");
        setVerifying(false);
        return;
      }
      router.push(json.data?.redirect ?? getNext() ?? "/account");
      router.refresh();
    } catch {
      setError("Network problem. Check your connection and try again.");
      setVerifying(false);
    }
  }

  async function resendCode() {
    const email = verifyEmail.trim().toLowerCase();
    if (!email || !email.includes("@") || resending) {
      if (!email || !email.includes("@")) setError("Enter the email address you signed up with.");
      return;
    }
    setResending(true);
    setResent(false);
    setError(null);
    try {
      await fetch("/api/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, next: getNext() ?? undefined }),
      });
      setResent(true);
    } catch {
      setError("Network problem. Check your connection and try again.");
    } finally {
      setResending(false);
    }
  }

  const useDifferentAccount = async () => {
    try {
      await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout" }),
      });
    } catch {
      /* Clearing the screen still lets them try another account. */
    }
    setMfaStep(false);
    setMfaCode("");
    setUseRecovery(false);
    setPassword("");
    setError(null);
    setNotice(null);
    setMfaName("");
  };

  const enter = async (a: Account) => {
    setBusyId(a.id);
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "login", userId: a.id, remember: true }),
    });
    setBusyId(null);
    if (res.ok) finish(a.role, a.name);
  };

  return (
    <div className="relative flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-8 sm:px-6 sm:py-10">
      {(busy || busyId !== null || success) && (
        <div className="fixed inset-0 z-[90] flex flex-col items-center justify-center bg-ink/55 backdrop-blur-sm">
          <div className="anim-pop flex flex-col items-center rounded-(--radius-xl) bg-surface px-8 py-8 shadow-2xl">
            {success ? (
              <>
                <span className="flex h-14 w-14 items-center justify-center rounded-full" style={{ background: "var(--km-primary)" }}>
                  <CheckCircle2 className="h-7 w-7 text-white" />
                </span>
                <p className="font-display mt-4 text-lg font-extrabold">Karibu, {success.split(" ")[0]}!</p>
                <p className="mt-1 text-sm text-quiet">Signing you in…</p>
              </>
            ) : (
              <>
                <Loader2 className="anim-spin h-10 w-10" style={{ color: "var(--km-primary)" }} />
                <p className="font-display mt-4 text-lg font-extrabold">Signing you in…</p>
                <p className="mt-1 text-sm text-quiet">Just a moment</p>
              </>
            )}
          </div>
        </div>
      )}
      <div className="grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-(--radius-xl) border border-edge bg-surface shadow-2xl md:grid-cols-2">
        {/* left: intro */}
        <div className="relative hidden flex-col justify-between overflow-hidden bg-ink p-10 text-white md:flex">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(90% 120% at 0% 0%, color-mix(in srgb, var(--km-accent) 26%, transparent), transparent 55%), radial-gradient(70% 90% at 100% 100%, color-mix(in srgb, var(--km-primary) 22%, transparent), transparent 52%)",
            }}
          />
          <div aria-hidden className="hero-grain pointer-events-none absolute inset-0" />
          <div className="relative">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-white/80 ring-1 ring-inset ring-white/15">
              <Sparkles className="h-3 w-3" style={{ color: "var(--km-accent)" }} /> Karibu PataKaribu
            </span>
            <h1 className="font-display mt-6 text-4xl font-extrabold leading-tight tracking-tight">
              Your village market,<br />
              <span style={{ color: "var(--km-accent)" }}>delivered.</span>
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-white/60">
              Verified shops, hot food, water, and neighbours selling nearby, all delivered across your zone by trusted boda riders.
            </p>
            <ul className="mt-8 space-y-3">
              {[
                { icon: <CheckCircle2 className="h-4 w-4" />, label: "Verified vendors & homes" },
                { icon: <CheckCircle2 className="h-4 w-4" />, label: "Live order tracking & delivery OTP" },
                { icon: <CheckCircle2 className="h-4 w-4" />, label: "M-Pesa & pay on delivery" },
              ].map((f, i) => (
                <li key={i} className="flex items-center gap-3 text-sm font-semibold text-white/80">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10" style={{ color: "var(--km-accent)" }}>
                    {f.icon}
                  </span>
                  {f.label}
                </li>
              ))}
            </ul>
          <div className="grid grid-cols-3 gap-3">
            {[
              { value: "60+", label: "verified stores" },
              { value: "30min", label: "avg delivery" },
              { value: "0", label: "agent fees" },
            ].map((s, i) => (
              <div key={i} className="rounded-(--radius-md) bg-white/5 p-3 ring-1 ring-inset ring-white/10">
                <div className="font-display text-xl font-extrabold">{s.value}</div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-white/50">{s.label}</div>
              </div>
            ))}
          </div>
          </div>
        </div>

        {/* right: card */}
        <div className="flex flex-col justify-center p-8 md:p-10">
          <div className="mx-auto w-full max-w-sm">
            <div className="mb-6 flex flex-col items-center text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full text-white shadow-sm" style={{ background: "var(--km-primary)" }}>
                {mfaStep ? <ShieldCheck className="h-6 w-6" /> : <Store className="h-6 w-6" />}
              </div>
              <h2 className="font-display mt-4 text-2xl font-extrabold tracking-tight">
                {mfaStep ? "Two-step verification" : "Welcome back"}
              </h2>
              <p className="mt-1 text-sm text-quiet">
                {mfaStep
                  ? mfaName
                    ? `Enter the code for ${mfaName}`
                    : "Enter the code from your authenticator app"
                  : "Sign in to your PataKaribu account"}
              </p>
            </div>

            <form className="space-y-4" onSubmit={submit}>
              {verifyStep ? (
                <>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold text-quiet">Email address</span>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
                      <input
                        value={verifyEmail}
                        onChange={(e) => setVerifyEmail(e.target.value)}
                        className="w-full rounded-(--radius-md) border border-edge bg-surface py-2.5 pl-10 pr-3 text-sm outline-none focus:border-(--km-primary)"
                        placeholder="you@example.com"
                        autoComplete="email"
                      />
                    </div>
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold text-quiet">6-digit code</span>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
                      <input
                        value={verifyCode}
                        onChange={(e) => setVerifyCode(e.target.value)}
                        className="w-full rounded-(--radius-md) border border-edge bg-surface py-2.5 pl-10 pr-3 text-sm tracking-[0.2em] outline-none focus:border-(--km-primary)"
                        placeholder="123456"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={8}
                      />
                    </div>
                  </label>
                  {notice && <Notice tone="brand" icon={<Mail className="h-4 w-4" />}>{notice}</Notice>}
                  {resent && <p className="text-sm font-bold text-emerald-700 dark:text-emerald-300">A new code was sent.</p>}
                  {error && <Notice icon={<ShieldCheck className="h-4 w-4" />}>{error}</Notice>}
                  <Button type="button" size="lg" full disabled={verifying || verifyCode.trim().length < 6} onClick={submitVerifyCode}>
                    {verifying ? (<><Loader2 className="anim-spin h-4 w-4" /> Verifying...</>) : (<><Check className="h-4 w-4" /> Verify and continue</>)}
                  </Button>
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <button type="button" onClick={resendCode} disabled={resending} className="font-bold" style={{ color: "var(--km-accent)" }}>
                      {resending ? "Sending..." : "Resend code"}
                    </button>
                    <button type="button" onClick={() => { setVerifyStep(false); setError(null); setNotice(null); }} className="font-bold text-quiet transition hover:text-body">
                      Back to sign in
                    </button>
                  </div>
                  <p className="text-center text-[11px] text-faint">You can also use the confirmation link in the same email.</p>
                </>
              ) : mfaStep ? (
                <>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold text-quiet">
                      {useRecovery ? "Recovery code" : "Authenticator code"}
                    </span>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
                      <input
                        value={mfaCode}
                        onChange={(e) => setMfaCode(e.target.value)}
                        className="w-full rounded-(--radius-md) border border-edge bg-surface py-2.5 pl-10 pr-3 text-sm tracking-[0.2em] outline-none focus:border-(--km-primary)"
                        placeholder={useRecovery ? "ABCDE-FGHJK" : "123456"}
                        inputMode={useRecovery ? "text" : "numeric"}
                        autoComplete="one-time-code"
                        autoFocus
                        required
                      />
                    </div>
                  </label>
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <label className="flex items-center gap-2 font-semibold text-quiet">
                      <input
                        type="checkbox"
                        checked={remember}
                        onChange={(e) => setRemember(e.target.checked)}
                        style={{ accentColor: "var(--km-primary)" }}
                      />{" "}
                      Remember me
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setUseRecovery((v) => !v);
                        setMfaCode("");
                        setError(null);
                      }}
                      className="font-bold"
                      style={{ color: "var(--km-accent)" }}
                    >
                      {useRecovery ? "Use authenticator app" : "Use a recovery code"}
                    </button>
                  </div>
                  {notice && (
                    <Notice tone="brand" icon={<ShieldCheck className="h-4 w-4" />}>
                      {notice}
                    </Notice>
                  )}
                  {error && <Notice icon={<ShieldCheck className="h-4 w-4" />}>{error}</Notice>}
                  <Button type="submit" size="lg" full disabled={busy}>
                    {busy ? (
                      <>
                        <Loader2 className="anim-spin h-4 w-4" /> Verifying…
                      </>
                    ) : (
                      "Verify and sign in"
                    )}
                  </Button>
                  <button
                    type="button"
                    onClick={useDifferentAccount}
                    className="w-full text-center text-xs font-bold text-quiet transition hover:text-body"
                  >
                    Use a different account
                  </button>
                </>
              ) : (
                <>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold text-quiet">Phone or email</span>
                    <div className="relative">
                      <AtSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
                      <input
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        className="w-full rounded-(--radius-md) border border-edge bg-surface py-2.5 pl-10 pr-3 text-sm outline-none focus:border-(--km-primary)"
                        placeholder="0722 123 456 or you@example.com"
                        autoComplete="username"
                        required
                      />
                    </div>
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold text-quiet">Password</span>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
                      <input
                        type={showPw ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full rounded-(--radius-md) border border-edge bg-surface py-2.5 pl-10 pr-10 text-sm outline-none focus:border-(--km-primary)"
                        placeholder="••••••••"
                        autoComplete="current-password"
                        required
                      />
                      <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-faint">
                        {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </label>
                  <div className="flex items-center justify-between text-xs">
                    <label className="flex items-center gap-2 font-semibold text-quiet">
                      <input
                        type="checkbox"
                        checked={remember}
                        onChange={(e) => setRemember(e.target.checked)}
                        style={{ accentColor: "var(--km-primary)" }}
                      />{" "}
                      Remember me
                    </label>
                    <Link
                      href="/forgot-password"
                      className="font-bold"
                      style={{ color: "var(--km-accent)" }}
                    >
                      Forgot password?
                    </Link>
                  </div>
                  {notice && (
                    <Notice tone="brand" icon={<CheckCircle2 className="h-4 w-4" />}>
                      {notice}
                    </Notice>
                  )}
                  {error && <Notice icon={<ShieldCheck className="h-4 w-4" />}>{error}</Notice>}
                  <Button type="submit" size="lg" full disabled={busy}>
                    {busy ? (
                      <>
                        <Loader2 className="anim-spin h-4 w-4" /> Signing in…
                      </>
                    ) : (
                      "Sign in"
                    )}
                  </Button>
                  <p className="text-center text-[11px] text-faint">
                    Use your phone number or email address with the same password.
                  </p>
                </>
              )}
            </form>

            {!mfaStep && (
              <p className="mt-5 text-center text-xs text-quiet">
                No account?{" "}
                <Link
                  href="/signup"
                  onClick={(e) => {
                    const target = getNext();
                    if (!target) return;
                    e.preventDefault();
                    router.push(`/signup?next=${encodeURIComponent(target)}`);
                  }}
                  className="font-bold"
                  style={{ color: "var(--km-accent)" }}
                >
                  Create one
                </Link>
              </p>
            )}

            {/* demo users — only rendered when DEMO_LOGIN=true on the server */}
            {accounts.length > 0 && (
            <div className="mt-7 border-t border-edge pt-5">
              <p className="mb-3 text-[10px] font-extrabold uppercase tracking-wider text-faint">Quick sign in</p>
              <div className="space-y-2">
                {accounts.map((a) => {
                  const info = ROLE_INFO[a.role] ?? ROLE_INFO.customer;
                  return (
                    <button
                      key={a.id}
                      onClick={() => enter(a)}
                      disabled={busyId === a.id}
                      className="card card-hover tap flex w-full items-center gap-3 p-3 text-left disabled:opacity-60"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white shadow-sm" style={{ background: "var(--km-primary)" }}>
                        {busyId === a.id ? <Loader2 className="anim-spin h-4 w-4" /> : info.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="font-display block text-sm font-extrabold">{a.name}</span>
                        <span className="block text-[11px] text-quiet">
                          {a.role === "vendor" && a.storeName ? `Vendor · ${a.storeName}` : a.role === "rider" ? "Rider · Boda delivery" : info.title} · {a.phone}
                        </span>
                      </span>
                      <ArrowRight className="h-4 w-4 shrink-0 text-faint" />
                    </button>
                  );
                })}
              </div>
            </div>
            )}

          </div>
        </div>
      </div>
    </div>
  );
}