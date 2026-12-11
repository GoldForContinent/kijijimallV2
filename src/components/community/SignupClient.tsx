"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  User2,
  Store,
  Loader2,
  ArrowRight,
  ArrowLeft,
  Eye,
  EyeOff,
  Lock,
  Phone,
  Mail,
  Check,
  Sparkles,
  ShieldCheck,
  LayoutDashboard,
  CalendarDays,
} from "lucide-react";
import { Button, Notice, inputCls } from "@/components/ui";
import { cn } from "@/lib/utils";
import { isAdultDob, isValidEmail, maxDobForAdult, SEX_OPTIONS } from "@/lib/identity";
import { GROUPS, GROUPS as GROUP_META } from "@/lib/catalogue";
import { BizIcon } from "@/components/BizIcon";

export interface TypeOpt {
  name: string;
  slug: string;
  icon: string;
  flowType: string;
  group: string;
  blurb: string;
}

interface ZoneOpt {
  name: string;
  slug: string;
}

const STEPS = ["Account", "Business", "Details"] as const;

export function SignupClient({ types, zones }: { types: TypeOpt[]; zones: ZoneOpt[] }) {
  const router = useRouter();

  const getNext = () => {
    try {
      const raw = new URLSearchParams(window.location.search).get("next");
      if (raw && raw.startsWith("/") && !raw.startsWith("//") && !raw.includes("\\")) return raw;
    } catch {
      /* ignore */
    }
    return null;
  };

  const [step, setStep] = useState(0);
  const [accountType, setAccountType] = useState<"customer" | "business">("customer");
  const [bizSlug, setBizSlug] = useState<string>("");
  const [openGroup, setOpenGroup] = useState<string>("");

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [sex, setSex] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);

  const [storeName, setStoreName] = useState("");
  const [zoneSlug, setZoneSlug] = useState(zones[0]?.slug ?? "");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verificationEmail, setVerificationEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);

  const selected = useMemo(() => types.find((t) => t.slug === bizSlug) ?? null, [types, bizSlug]);
  const selectedGroup = useMemo(
    () => GROUP_META.find((g) => g.key === selected?.group) ?? null,
    [selected]
  );

  /* groups that actually have enabled types */
  const groups = useMemo(
    () =>
      GROUPS.map((g) => ({ meta: g, items: types.filter((t) => t.group === g.key) })).filter(
        (g) => g.items.length > 0
      ),
    [types]
  );

  const stepValid = (() => {
    if (step === 0) return true;
    if (step === 1) return accountType === "customer" || !!bizSlug;
    const pwOk = password.length >= 8 && password === confirm;
    const base =
      name.trim().length >= 2 &&
      username.trim().length >= 3 &&
      phone.trim().length >= 10 &&
      email.trim() !== "" &&
      isValidEmail(email) &&
      sex !== "" &&
      isAdultDob(dateOfBirth) &&
      pwOk;
    if (accountType === "business")
      return base && (selected?.flowType === "housing" || storeName.trim().length >= 2);
    return base;
  })();

  async function submit() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountType,
          name,
          username,
          phone,
          email,
          sex,
          dateOfBirth,
          password,
          businessTypeSlug: accountType === "business" ? bizSlug : undefined,
          storeName: accountType === "business" ? storeName : undefined,
          zoneSlug: accountType === "business" ? zoneSlug : undefined,
          next: getNext() ?? undefined,
        }),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error ?? "Could not create your account.");
        setBusy(false);
        return;
      }
      if (json.data?.requiresVerification) {
        setVerificationEmail(json.data.email ?? email);
        setBusy(false);
        return;
      }
      router.push(getNext() ?? json.data.redirect ?? "/account");
      router.refresh();
    } catch {
      setError("Network problem. Check your connection and try again.");
      setBusy(false);
    }
  }

  async function resendVerification() {
    if (!verificationEmail || resending) return;
    setResending(true);
    setResent(false);
    setError(null);
    try {
      await fetch("/api/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: verificationEmail, next: getNext() ?? undefined }),
      });
      setResent(true);
    } catch {
      setError("Network problem. Check your connection and try again.");
    } finally {
      setResending(false);
    }
  }

  async function verifyCode() {
    if (!verificationEmail || verifying) return;
    const token = code.replace(/\s+/g, "").trim();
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
        body: JSON.stringify({ email: verificationEmail, token, next: getNext() ?? undefined }),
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

  const next = () => {
    setError(null);
    if (step === 2) return submit();
    /* customers skip the business step */
    if (step === 0 && accountType === "customer") return setStep(2);
    setStep(step + 1);
  };

  const back = () => {
    setError(null);
    if (step === 2 && accountType === "customer") return setStep(0);
    setStep(Math.max(0, step - 1));
  };

  if (verificationEmail) {
    const returnPath = getNext();
    const loginHref = returnPath ? `/login?next=${encodeURIComponent(returnPath)}` : "/login";
    return (
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-xl flex-col justify-center px-4 py-8 sm:px-6">
        <div className="rounded-(--radius-xl) border border-edge bg-surface p-6 shadow-xl md:p-8">
          <span className="tint-accent inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em]">
            <Mail className="h-3 w-3" /> Check your email
          </span>
          <h1 className="font-display mt-4 text-2xl font-extrabold">Enter your verification code</h1>
          <p className="mt-2 text-sm leading-relaxed text-quiet">
            We sent a 6-digit code to <b className="text-body">{verificationEmail}</b>. Enter it here to
            activate your account. You can also use the confirmation link in the same email.
            {returnPath ? " After verification you'll be taken back to where you left off." : ""}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void verifyCode();
            }}
          >
            <label className="mt-5 block">
              <span className="mb-1.5 block text-xs font-bold text-quiet">Verification code</span>
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
                className={inputCls}
                placeholder="Enter 6-digit code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={8}
                autoFocus
              />
            </label>
            <p className="mt-2 text-[11px] text-faint">
              Didn&apos;t get it? Check spam/junk, then resend. The same email also contains a confirmation link.
            </p>
            {error && (
              <Notice icon={<ShieldCheck className="h-4 w-4" />} className="mt-4">
                {error}
              </Notice>
            )}
            {resent && (
              <p className="mt-4 text-sm font-bold text-emerald-700 dark:text-emerald-300">
                A new code was sent.
              </p>
            )}
            <div className="mt-6 flex flex-col gap-3">
              <Button size="lg" full type="submit" disabled={verifying || code.trim().length < 6}>
                {verifying ? <Loader2 className="anim-spin h-4 w-4" /> : <Check className="h-4 w-4" />}
                {verifying ? "Verifying..." : "Verify and continue"}
              </Button>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Button size="lg" full variant="outline" onClick={resendVerification} disabled={resending}>
                  {resending ? <Loader2 className="anim-spin h-4 w-4" /> : <Mail className="h-4 w-4" />}
                  {resending ? "Sending..." : "Resend code"}
                </Button>
                <Link
                  href={loginHref}
                  className="tap flex min-h-11 items-center justify-center rounded-(--radius-lg) border border-edge px-5 text-sm font-bold text-quiet transition hover:border-line2 hover:text-body"
                >
                  Back to sign in
                </Link>
              </div>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-3xl flex-col justify-center px-4 py-8 sm:px-6 sm:py-10">
      {/* ---------- heading ---------- */}
      <div className="mb-6 text-center">
        <span className="tint-accent inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em]">
          <Sparkles className="h-3 w-3" /> Free to join
        </span>
        <h1 className="font-display mt-3 text-3xl font-extrabold tracking-tight md:text-4xl">
          Create your account
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-quiet">
          Customers shop and order. Businesses pick their trade and get the dashboard that fits how
          they actually work.
        </p>
      </div>

      {/* ---------- stepper ---------- */}
      <ol className="mx-auto mb-6 flex w-full max-w-md items-center">
        {STEPS.map((label, i) => {
          const active = i === step;
          const done = i < step;
          return (
            <li key={label} className="flex flex-1 items-center last:flex-none">
              <button
                type="button"
                onClick={() => i < step && setStep(i)}
                className={cn(
                  "flex items-center gap-2 text-xs font-extrabold transition",
                  active ? "text-body" : done ? "text-body/70" : "text-faint"
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-full text-[11px]",
                    active
                      ? "bg-ink text-white"
                      : done
                        ? "tint-brand"
                        : "border border-edge bg-surface text-faint"
                  )}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
                </span>
                <span className="hidden sm:inline">{label}</span>
              </button>
              {i < STEPS.length - 1 && (
                <span className={cn("mx-2 h-px flex-1", done ? "bg-(--km-primary)/40" : "bg-line")} />
              )}
            </li>
          );
        })}
      </ol>

      <div className="rounded-(--radius-xl) border border-edge bg-surface p-6 shadow-xl md:p-8">
        {error && (
          <Notice icon={<ShieldCheck className="h-4 w-4" />} className="mb-5">
            {error}
          </Notice>
        )}

        {/* ================= STEP 1 — account type ================= */}
        {step === 0 && (
          <div className="anim-fade-up">
            <h2 className="font-display text-lg font-extrabold">Who is this account for?</h2>
            <p className="mt-1 text-sm text-quiet">
              Businesses get their own storefront and dashboard. You can always add one later.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {(
                [
                  {
                    key: "customer" as const,
                    title: "Customer",
                    sub: "Shop, order food, get deliveries, sell as an individual.",
                    icon: <User2 className="h-5 w-5" />,
                  },
                  {
                    key: "business" as const,
                    title: "Business",
                    sub: "Run a shop, kitchen, pharmacy or service in the mtaani.",
                    icon: <Store className="h-5 w-5" />,
                  },
                ] satisfies { key: "customer" | "business"; title: string; sub: string; icon: React.ReactNode }[]
              ).map((o) => {
                const on = accountType === o.key;
                return (
                  <button
                    key={o.key}
                    type="button"
                    onClick={() => setAccountType(o.key)}
                    className={cn(
                      "tap relative flex flex-col gap-3 rounded-(--radius-lg) border p-5 text-left transition",
                      on
                        ? "border-(--km-primary) bg-(--km-primary)/5 shadow-sm"
                        : "border-edge hover:border-line2"
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-11 w-11 items-center justify-center rounded-(--radius-sm)",
                        on ? "bg-ink text-white" : "tint"
                      )}
                    >
                      {o.icon}
                    </span>
                    <span>
                      <span className="font-display block text-base font-extrabold">{o.title}</span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-quiet">{o.sub}</span>
                    </span>
                    {on && (
                      <span className="absolute right-4 top-4 flex h-5 w-5 items-center justify-center rounded-full bg-ink text-white">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ================= STEP 2 — business type ================= */}
        {step === 1 && (
          <div className="anim-fade-up">
            <h2 className="font-display text-lg font-extrabold">What kind of business do you run?</h2>
            <p className="mt-1 text-sm text-quiet">
              This decides your dashboard. A restaurant and a minimart work in different ways, so
              they get different tools.
            </p>

            <div className="mt-4 space-y-4">
              {groups.map(({ meta, items }) => {
                const open = openGroup === meta.key || (openGroup === "" && meta.key === "shop");
                return (
                  <div key={meta.key} className="overflow-hidden rounded-(--radius-lg) border border-edge">
                    <button
                      type="button"
                      onClick={() => setOpenGroup(open ? "__closed" : meta.key)}
                      className="flex w-full items-center justify-between gap-3 bg-mist/40 px-4 py-3 text-left transition hover:bg-mist/70"
                    >
                      <span>
                        <span className="block text-sm font-extrabold">{meta.label}</span>
                        <span className="mt-0.5 block text-[11px] text-quiet">{meta.tagline}</span>
                      </span>
                      <span className="shrink-0 text-[11px] font-bold text-quiet">
                        {items.length} {items.length === 1 ? "type" : "types"}
                      </span>
                    </button>

                    {open && (
                      <div className="grid gap-2 p-3 sm:grid-cols-2">
                        {items.map((t) => {
                          const on = bizSlug === t.slug;
                          return (
                            <button
                              key={t.slug}
                              type="button"
                              onClick={() => setBizSlug(t.slug)}
                              className={cn(
                                "tap flex items-start gap-3 rounded-(--radius-md) border p-3 text-left transition",
                                on
                                  ? "border-(--km-primary) bg-(--km-primary)/5"
                                  : "border-edge hover:border-line2"
                              )}
                            >
                              <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-(--radius-sm)", on ? "bg-ink text-white" : "tint")}>
                                <BizIcon name={t.icon} className="h-4.5 w-4.5" />
                              </span>
                              <span className="min-w-0">
                                <span className="block text-sm font-bold leading-tight">{t.name}</span>
                                <span className="mt-0.5 block text-[11px] leading-snug text-quiet">{t.blurb}</span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {selectedGroup && (
              <div className="anim-fade-up mt-4 flex items-start gap-3 rounded-(--radius-lg) border border-edge bg-mist/40 p-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink text-white">
                  <LayoutDashboard className="h-4.5 w-4.5" />
                </span>
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-quiet">
                    {selectedGroup.vendorPitch}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed">{selectedGroup.outcome}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= STEP 3 — details ================= */}
        {step === 2 && (
          <form
            className="anim-fade-up"
            onSubmit={(e) => {
              e.preventDefault();
              next();
            }}
          >
            <h2 className="font-display text-lg font-extrabold">Your details</h2>
            <p className="mt-1 text-sm text-quiet">
              {accountType === "business" && selected
                ? `Setting you up as a ${selected.name.toLowerCase()}.`
                : "Takes a few seconds."}
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-quiet">
                  {accountType === "business" ? "Your name" : "Full name"}
                </span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={inputCls}
                  placeholder="Kiprop arap"
                  autoComplete="name"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-quiet">Username</span>
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                  className={inputCls}
                  placeholder="kiprop"
                  autoComplete="username"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-quiet">Phone number</span>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-4 top-1/2 mt-0.75 h-4 w-4 -translate-y-1/2 text-faint" />
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className={cn(inputCls, "pl-11")}
                    placeholder="0722 123 456"
                    inputMode="tel"
                    autoComplete="tel"
                  />
                </div>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-quiet">Email address</span>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-4 top-1/2 mt-0.75 h-4 w-4 -translate-y-1/2 text-faint" />
                  <input
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={cn(inputCls, "pl-11")}
                    placeholder="you@example.com"
                    inputMode="email"
                    autoComplete="email"
                    required
                  />
                </div>
                <p className="mt-1 text-[10px] text-faint">
                  You can sign in with either this email or your phone number.
                </p>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-quiet">Date of birth</span>
                <div className="relative">
                  <CalendarDays className="pointer-events-none absolute left-4 top-1/2 mt-0.75 h-4 w-4 -translate-y-1/2 text-faint" />
                  <input
                    type="date"
                    value={dateOfBirth}
                    max={maxDobForAdult()}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className={cn(inputCls, "pl-11")}
                    autoComplete="bday"
                    required
                  />
                </div>
                <p
                  className={cn(
                    "mt-1 text-[10px]",
                    dateOfBirth && !isAdultDob(dateOfBirth)
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-faint"
                  )}
                >
                  {dateOfBirth && !isAdultDob(dateOfBirth)
                    ? "You must be 18 or older to join."
                    : "PataKaribu is for people aged 18 and over."}
                </p>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-quiet">Sex</span>
                <select
                  value={sex}
                  onChange={(e) => setSex(e.target.value)}
                  className={inputCls}
                  required
                >
                  <option value="" disabled>
                    Select…
                  </option>
                  {SEX_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[10px] text-faint">
                  Required for legal and profile records.
                </p>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-quiet">Password</span>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-4 top-1/2 mt-0.75 h-4 w-4 -translate-y-1/2 text-faint" />
                  <input
                    type={showPw ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={cn(inputCls, "pl-11 pr-11")}
                    placeholder="••••••••"
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    className="tap absolute right-4 top-1/2 mt-0.75 -translate-y-1/2 text-faint transition hover:text-body"
                    aria-label={showPw ? "Hide password" : "Show password"}
                  >
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className={cn("mt-1 text-[10px]", password && password.length < 8 ? "text-rose-600 dark:text-rose-400" : "text-faint")}>
                  At least 8 characters.
                </p>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-quiet">Confirm password</span>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-4 top-1/2 mt-0.75 h-4 w-4 -translate-y-1/2 text-faint" />
                  <input
                    type="password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    className={cn(inputCls, "pl-11")}
                    placeholder="••••••••"
                    autoComplete="new-password"
                  />
                </div>
                {confirm && confirm !== password && (
                  <p className="mt-1 text-[10px] text-rose-600 dark:text-rose-400">
                    Passwords don&apos;t match.
                  </p>
                )}
              </label>
            </div>

            {/* ---------- business details ---------- */}
            {accountType === "business" && (
              <div className="mt-6 rounded-(--radius-lg) border border-dashed border-line2 p-4">
                <p className="flex items-center gap-2 text-sm font-extrabold">
                  <Store className="h-4 w-4" style={{ color: "var(--km-accent)" }} /> Your business
                </p>
                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                  {selected?.flowType !== "housing" && (
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-bold text-quiet">Business name</span>
                      <input
                        value={storeName}
                        onChange={(e) => setStoreName(e.target.value)}
                        className={inputCls}
                        placeholder="Baraka Shop"
                      />
                    </label>
                  )}
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold text-quiet">Area</span>
                    <select
                      value={zoneSlug}
                      onChange={(e) => setZoneSlug(e.target.value)}
                      className={inputCls}
                    >
                      {zones.map((z) => (
                        <option key={z.slug} value={z.slug}>
                          {z.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <p className="mt-3 flex items-start gap-2 rounded-(--radius-sm) bg-mist/60 p-3 text-[11px] leading-relaxed text-quiet">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--km-primary)" }} />
                  {selected?.flowType === "housing" ? (
                    <>
                      Your landlord console opens straight away. Post monthly rentals or short stays, and our
                      team verifies each one with a site visit before it appears in search.
                    </>
                  ) : (
                    <>
                      Your store starts as <span className="font-bold text-body">pending review</span>. You can
                      set up your menu or catalogue straight away. A PataKaribu admin verifies the store before
                      it appears to customers.
                    </>
                  )}
                </p>
              </div>
            )}

            <p className="mt-5 text-[11px] leading-relaxed text-faint">
              By creating an account you confirm you are <b className="text-body">18 or older</b> and agree
              to deal fairly, to meet in public places for marketplace trades, and to keep medicine sales
              to the pharmacy consult flow.
            </p>
            {/* enables Enter-to-submit without a second visible button */}
            <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
          </form>
        )}

        {/* ================= nav ================= */}
        <div className="mt-6 flex items-center gap-3">
          {step > 0 && (
            <Button type="button" variant="outline" onClick={back} disabled={busy}>
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
          )}
          <Button
            size="lg"
            full
            onClick={step === 2 ? submit : next}
            disabled={!stepValid || busy}
          >
            {busy ? (
              <>
                <Loader2 className="anim-spin h-4 w-4" /> Creating account…
              </>
            ) : step === 2 ? (
              <>
                Create account <Check className="h-4 w-4" />
              </>
            ) : (
              <>
                Continue <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
        </div>

        <p className="mt-5 text-center text-xs text-quiet">
          Already have an account?{" "}
          <Link href="/login" className="font-bold" style={{ color: "var(--km-accent)" }}>
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
