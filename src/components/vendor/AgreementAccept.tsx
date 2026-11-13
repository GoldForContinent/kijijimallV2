"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, FileSignature } from "lucide-react";
import { Button, Card, Notice } from "@/components/ui";

/* The vendor reads the agreement and accepts it.
   The acceptance is recorded with the version, the time, the device and the
   hash of the text that was on screen — that record is what the platform
   relies on if a fee is ever not paid. */

export function AgreementAccept({
  version,
  title,
  body,
  accepted,
  acceptedAt,
  acceptedVersion,
  vendorName,
}: {
  version: string;
  title: string;
  body: string;
  accepted: boolean;
  acceptedAt: string | null;
  acceptedVersion: string | null;
  vendorName: string;
}) {
  const [typedName, setTypedName] = useState("");
  const [read, setRead] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();

  const accept = async () => {
    setBusy(true);
    setErr(null);
    const res = await fetch("/api/vendor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "agreementAccept", typedName }),
    });
    const json = await res.json();
    setBusy(false);
    if (!json.ok) {
      setErr(json.error ?? "Could not record your acceptance");
      return;
    }
    router.push("/vendor");
    router.refresh();
  };

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full tint">
            <FileSignature className="h-5 w-5" />
          </span>
          <div>
            <h1 className="font-display text-lg font-extrabold">{title}</h1>
            <p className="mt-0.5 text-xs text-quiet">
              Version {version} · effective for {vendorName}
            </p>
          </div>
        </div>

        {accepted && (
          <div className="mt-4 rounded-(--radius-md) border border-emerald-300 bg-emerald-50 px-4 py-3 dark:border-emerald-500/30 dark:bg-emerald-500/10">
            <p className="text-sm font-extrabold text-emerald-800 dark:text-emerald-300">
              You have signed this agreement
            </p>
            <p className="mt-0.5 text-xs text-quiet">
              {acceptedVersion ? `Version ${acceptedVersion} · ` : ""}
              {acceptedAt ? new Date(acceptedAt).toLocaleString() : ""}
            </p>
          </div>
        )}

        <div className="prose prose-sm mt-4 max-w-none whitespace-pre-wrap rounded-(--radius-md) border border-edge bg-surface2 p-4 text-[13px] leading-relaxed text-body">
          {body}
        </div>
      </Card>

      {!accepted && (
        <Card className="p-5">
          <p className="text-sm font-extrabold">Accept this agreement</p>
          <p className="mt-1 text-xs text-quiet">
            By accepting you confirm you have read the agreement, that you are authorised to bind the
            business named in it, and that you accept the fee terms in section 3. We record the version,
            the date and time, and the device and network address you accepted it from.
          </p>

          {err && (
            <Notice icon={<AlertTriangle className="h-4 w-4" />} className="mt-3">
              {err}
            </Notice>
          )}

          <label className="mt-4 flex items-start gap-2.5 text-xs">
            <input type="checkbox" checked={read} onChange={(e) => setRead(e.target.checked)} className="mt-0.5" />
            <span className="text-quiet">
              I have read the whole agreement, including the fee, the payment terms and what happens if
              fees are not paid.
            </span>
          </label>

          <div className="mt-3">
            <label className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">
              Type your full name to confirm
            </label>
            <input
              value={typedName}
              onChange={(e) => setTypedName(e.target.value)}
              placeholder={vendorName}
              className="mt-1.5 w-full rounded-(--radius-sm) border border-edge bg-surface2 px-4 py-3 text-sm outline-none focus:border-(--km-primary)"
            />
          </div>

          <Button
            className="mt-4"
            disabled={!read || typedName.trim().length < 3 || busy}
            onClick={accept}
          >
            <Check className="h-4 w-4" />
            {busy ? "Recording…" : "Accept agreement"}
          </Button>
          <p className="mt-2 text-[10px] text-faint">
            A typed name is not a scanned signature: what makes this record hold up is the version, the
            timestamp and the device it came from.
          </p>
        </Card>
      )}
    </div>
  );
}
