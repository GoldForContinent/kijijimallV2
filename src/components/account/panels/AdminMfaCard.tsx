"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Loader2, RefreshCw, ShieldCheck, ShieldOff, Smartphone } from "lucide-react";
import { Badge, Button, Card, Field, Notice, inputCls } from "@/components/ui";
import { cn } from "@/lib/utils";

/* Two-step verification for the platform admin.

   TOTP factors are owned by Supabase Auth, so this card only drives enrolment,
   verification and the one-time recovery codes that keep a lost phone from
   locking the only admin out. */

interface MfaStatus {
  linked: boolean;
  enrolled: boolean;
  currentLevel?: string | null;
  factors: { id: string; type: string; name: string }[];
  recoveryRemaining: number;
}

interface Enrolment {
  factorId: string;
  qrCode: string;
  secret: string;
}

export function AdminMfaCard({ required = false }: { required?: boolean }) {
  const [status, setStatus] = useState<MfaStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [enrolment, setEnrolment] = useState<Enrolment | null>(null);
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState<string[] | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmDisable, setConfirmDisable] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/mfa", { cache: "no-store" });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error ?? "Could not load two-step verification.");
        return;
      }
      setStatus(json.data as MfaStatus);
    } catch {
      setError("Network problem. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    /* Initial status comes from the server; this is a one-time fetch. */
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function post(action: string, extra: Record<string, unknown> = {}) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/mfa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error ?? "That did not work. Try again.");
        return null;
      }
      return json.data as Record<string, unknown>;
    } catch {
      setError("Network problem. Check your connection and try again.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function startEnrolment() {
    const data = await post("enroll");
    if (!data) return;
    setEnrolment({
      factorId: String(data.factorId),
      qrCode: String(data.qrCode),
      secret: String(data.secret),
    });
    setCode("");
    setCodes(null);
  }

  async function verifyEnrolment(e: React.FormEvent) {
    e.preventDefault();
    if (!enrolment || !code.trim()) return;
    const data = await post("verify", { factorId: enrolment.factorId, code: code.trim() });
    if (!data) return;
    setCodes(data.recoveryCodes as string[]);
    setEnrolment(null);
    setCode("");
    await load();
  }

  async function regenerate() {
    const data = await post("regenerate-recovery");
    if (!data) return;
    setCodes(data.recoveryCodes as string[]);
    await load();
  }

  async function disable() {
    const data = await post("disable");
    if (!data) return;
    setConfirmDisable(false);
    setCodes(null);
    await load();
  }

  async function copyCodes() {
    if (!codes) return;
    try {
      await navigator.clipboard.writeText(codes.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* Selecting the codes by hand still works. */
    }
  }

  return (
    <Card className={cn("p-6", required && "border-amber-300 dark:border-amber-500/40")}>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full tint-brand">
          <ShieldCheck className="h-5 w-5" />
        </span>
        <div>
          <h2 className="font-display text-lg font-extrabold">Two-step verification</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-quiet">
            Protect the admin dashboard with a code from your authenticator app. This is separate
            from your password and works even if someone learns it.
          </p>
        </div>
      </div>

      {required && (
        <div className="mt-4">
          <Notice tone="warn" icon={<ShieldCheck className="h-4 w-4" />}>
            Two-step verification is off. Set it up again to keep admin access protected.
          </Notice>
        </div>
      )}

      {loading ? (
        <div className="mt-5 flex items-center gap-2 text-xs text-quiet">
          <Loader2 className="anim-spin h-4 w-4" /> Checking status…
        </div>
      ) : !status?.linked ? (
        <div className="mt-5">
          <Notice icon={<ShieldCheck className="h-4 w-4" />}>
            This admin account is not linked to the sign-in service, so two-step verification
            cannot be enabled yet.
          </Notice>
        </div>
      ) : enrolment ? (
        <form className="mt-5 space-y-4" onSubmit={verifyEnrolment}>
          <div className="grid gap-5 sm:grid-cols-[auto_1fr] sm:items-center">
            <div className="rounded-(--radius-md) border border-edge bg-white p-3">
              {/* Supabase returns the QR as a data URI. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={enrolment.qrCode}
                alt="QR code for your authenticator app"
                width={168}
                height={168}
                className="h-[168px] w-[168px]"
              />
            </div>
            <div className="space-y-2 text-xs text-quiet">
              <p className="font-bold text-body">1. Scan the code with your authenticator app.</p>
              <p>2. Enter the 6-digit code it shows to finish setup.</p>
              <p className="pt-1 font-bold text-body">Can&apos;t scan it?</p>
              <p>Type this key into the app instead:</p>
              <code className="block select-all break-all rounded-(--radius-sm) border border-edge bg-surface2 px-3 py-2 font-mono text-[11px] tracking-wider text-body">
                {enrolment.secret}
              </code>
            </div>
          </div>

          <Field label="6-digit code">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className={cn(inputCls, "max-w-[12rem] tracking-[0.3em]")}
              placeholder="123456"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              required
            />
          </Field>

          {error && <Notice icon={<ShieldCheck className="h-4 w-4" />}>{error}</Notice>}

          <div className="flex flex-wrap gap-3">
            <Button type="submit" size="lg" disabled={busy || code.trim().length < 6}>
              {busy ? (
                <>
                  <Loader2 className="anim-spin h-4 w-4" /> Verifying…
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" /> Turn on two-step verification
                </>
              )}
            </Button>
            <Button
              type="button"
              size="lg"
              variant="outline"
              disabled={busy}
              onClick={() => {
                setEnrolment(null);
                setCode("");
                setError(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : status.enrolled ? (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="positive">On</Badge>
            {status.factors.map((factor) => (
              <span
                key={factor.id}
                className="inline-flex items-center gap-1.5 rounded-full bg-mist px-3 py-1 text-[11px] font-semibold text-quiet"
              >
                <Smartphone className="h-3.5 w-3.5" /> {factor.name}
              </span>
            ))}
          </div>
          <p className="text-xs text-quiet">
            {status.recoveryRemaining > 0
              ? `${status.recoveryRemaining} one-time recovery codes remaining.`
              : "No recovery codes remaining. Generate a new set and keep it somewhere safe."}
          </p>

          {codes && (
            <RecoveryCodes codes={codes} copied={copied} onCopy={copyCodes} />
          )}

          {error && <Notice icon={<ShieldCheck className="h-4 w-4" />}>{error}</Notice>}

          <div className="flex flex-wrap gap-3">
            <Button type="button" size="lg" variant="outline" disabled={busy} onClick={regenerate}>
              {busy ? (
                <>
                  <Loader2 className="anim-spin h-4 w-4" /> Working…
                </>
              ) : (
                <>
                  <RefreshCw className="h-4 w-4" /> New recovery codes
                </>
              )}
            </Button>
            {!confirmDisable ? (
              <Button
                type="button"
                size="lg"
                variant="outline"
                disabled={busy}
                onClick={() => setConfirmDisable(true)}
                className="text-rose-700 dark:text-rose-300"
              >
                <ShieldOff className="h-4 w-4" /> Turn off
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  size="lg"
                  onClick={disable}
                  disabled={busy}
                  className="bg-rose-600 text-white hover:bg-rose-700"
                >
                  {busy ? (
                    <>
                      <Loader2 className="anim-spin h-4 w-4" /> Turning off…
                    </>
                  ) : (
                    "Yes, turn it off"
                  )}
                </Button>
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  disabled={busy}
                  onClick={() => setConfirmDisable(false)}
                >
                  Cancel
                </Button>
              </>
            )}
          </div>
          {confirmDisable && (
            <Notice tone="warn" icon={<ShieldOff className="h-4 w-4" />}>
              Turning this off removes the authenticator factor and all recovery codes. You can
              set it up again straight away.
            </Notice>
          )}
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          <p className="text-xs text-quiet">
            Use any authenticator app. Setup takes about a minute and you can turn it off later
            from this page.
          </p>
          {codes && <RecoveryCodes codes={codes} copied={copied} onCopy={copyCodes} />}
          {error && <Notice icon={<ShieldCheck className="h-4 w-4" />}>{error}</Notice>}
          <Button type="button" size="lg" onClick={startEnrolment} disabled={busy}>
            {busy ? (
              <>
                <Loader2 className="anim-spin h-4 w-4" /> Starting…
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" /> Set up two-step verification
              </>
            )}
          </Button>
        </div>
      )}
    </Card>
  );
}

function RecoveryCodes({
  codes,
  copied,
  onCopy,
}: {
  codes: string[];
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="rounded-(--radius-md) border border-edge bg-surface2 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold text-body">Save these recovery codes now</p>
        <button
          type="button"
          onClick={onCopy}
          className="inline-flex items-center gap-1.5 text-[11px] font-bold"
          style={{ color: "var(--km-accent)" }}
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <p className="mt-1 text-[11px] leading-relaxed text-quiet">
        Each code works once and replaces your authenticator code at sign-in. Store them somewhere
        private. They are not shown again.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-xs text-body sm:grid-cols-4">
        {codes.map((code) => (
          <span key={code} className="select-all rounded-(--radius-sm) bg-surface px-2 py-1.5 text-center">
            {code}
          </span>
        ))}
      </div>
    </div>
  );
}
