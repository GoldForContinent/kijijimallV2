"use client";

import { useRef, useState } from "react";
import {
  Stethoscope,
  FileText,
  ShieldCheck,
  Upload,
  Camera,
  Check,
  Loader2,
  Pill,
  AlertTriangle,
  Phone,
  Plus,
  Minus,
  PackageOpen,
} from "lucide-react";
import { useCart } from "../cart/CartContext";
import { Img } from "../Img";
import { cn, ksh } from "@/lib/utils";
import { Button, Card, EmptyState, Field, inputCls } from "../ui";
import type { ShopProduct, StoreBase } from "./ShopFlow";

/* ==========================================================================
   PHARMACY FLOW — consult first, never a free-browse cart of medicines.

   The difference from a minimart is the whole point of this screen:

   1. The first thing you see is a pharmacist, not a shelf.
   2. Prescription medicines are NOT browsable. To get anything that needs
      a script you either talk to the pharmacist or upload the script.
   3. Only a narrow over-the-counter shelf is openly orderable, and every
      item on it says so.

   The prescription lines never even reach the browser — the server sends
   only the over-the-counter products plus a count of what it held back.
   ========================================================================== */

export function PharmacyFlow({
  store,
  products,
  restrictedCount,
}: {
  store: StoreBase;
  products: ShopProduct[];
  /** how many prescription lines are held back from the shelf */
  restrictedCount: number;
}) {
  const { add, lines, setQty, showToast } = useCart();
  const [mode, setMode] = useState<"consult" | "prescription">("consult");

  const lineFor = (p: ShopProduct) =>
    lines.find((l) => l.productId === p.id && (l.dealId ?? 0) === (p.deal?.id ?? 0));

  const addOne = (p: ShopProduct) =>
    add({
      productId: p.id,
      dealId: p.deal?.id,
      name: p.name,
      image: p.image,
      price: p.deal ? p.deal.price : p.price,
      storeId: store.id,
      storeSlug: store.slug,
      storeName: store.name,
      minOrder: store.minOrder,
    });

  return (
    <div className="space-y-6">
      {/* ---------- consult-first hero ---------- */}
      <div className="relative overflow-hidden rounded-(--radius-xl) bg-ink p-5 text-white md:p-7">
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(80% 120% at 100% 0%, color-mix(in srgb, var(--km-primary) 45%, transparent), transparent 62%)",
          }}
        />
        <div className="relative">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white/90 ring-1 ring-inset ring-white/15">
            <ShieldCheck className="h-3 w-3" /> Consult before you buy
          </span>
          <h2 className="mt-3 font-display text-xl font-extrabold tracking-tight md:text-2xl">
            Talk to a pharmacist first
          </h2>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-white/70">
            We are a licensed chemist. Medicines that need a prescription are dispensed only after a
            pharmacist has reviewed your request — never straight off a shelf.
          </p>

          <div className="mt-4 flex flex-wrap gap-2.5">
            <button
              onClick={() => setMode("consult")}
              className={cn(
                "tap flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-extrabold transition",
                mode === "consult" ? "bg-white text-ink" : "bg-white/10 text-white hover:bg-white/20"
              )}
            >
              <Stethoscope className="h-4 w-4" /> Ask a pharmacist
            </button>
            <button
              onClick={() => setMode("prescription")}
              className={cn(
                "tap flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-extrabold transition",
                mode === "prescription" ? "bg-white text-ink" : "bg-white/10 text-white hover:bg-white/20"
              )}
            >
              <FileText className="h-4 w-4" /> Upload a prescription
            </button>
            <a
              href={`tel:${store.phone ?? ""}`}
              className="tap flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-extrabold text-white transition hover:brightness-110"
              style={{ background: "var(--km-accent)" }}
            >
              <Phone className="h-4 w-4" /> Call the pharmacy
            </a>
          </div>
        </div>
      </div>

      {/* ---------- the request form ---------- */}
      <ConsultForm store={store} mode={mode} />

      {/* ---------- restricted OTC shelf ---------- */}
      <section id="category-otc" className="scroll-mt-28">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 font-display text-base font-extrabold">
              <Pill className="h-4 w-4" style={{ color: "var(--km-primary)" }} /> Over-the-counter shelf
            </h3>
            <p className="mt-0.5 text-xs text-quiet">
              A short list of items a chemist can sell without a prescription. Anything stronger needs a
              review first.
            </p>
          </div>
          <span className="tint rounded-full px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider">
            No prescription needed
          </span>
        </div>

        {products.length === 0 ? (
          <EmptyState
            icon={<PackageOpen className="h-6 w-6" />}
            title="No over-the-counter items listed yet"
            sub="Send a consultation and the pharmacist will tell you what is available."
          />
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-3.5 md:grid-cols-3 lg:grid-cols-4">
            {products.map((p) => {
              const line = lineFor(p);
              return (
                <div
                  key={p.id}
                  className="anim-fade-up flex flex-col overflow-hidden rounded-(--radius-md) border border-edge bg-surface p-2.5 shadow-xs transition hover:shadow-md"
                >
                  <div className="relative">
                    <Img src={p.image} alt={p.name} className="h-28 rounded-(--radius-sm) md:h-32" zoom />
                    <span className="absolute left-2 top-2 rounded-full bg-white/92 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-[color:var(--km-primary)]">
                      OTC
                    </span>
                  </div>
                  <p className="mt-2.5 text-[13px] font-bold leading-tight">{p.name}</p>
                  {p.description && <p className="mt-0.5 line-clamp-1 text-[11px] text-quiet">{p.description}</p>}
                  <p className="price mt-1 text-sm font-extrabold">{ksh(p.deal ? p.deal.price : p.price)}</p>
                  <div className="mt-2 flex-1" />
                  {line ? (
                    <div className="flex items-center justify-between gap-2 rounded-full bg-mist p-1">
                      <button
                        onClick={() => setQty(line.key, line.qty - 1)}
                        className="tap flex h-7 w-7 items-center justify-center rounded-full text-white shadow-xs"
                        style={{ background: "var(--km-primary)" }}
                        aria-label={`Remove one ${p.name}`}
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="price text-xs font-extrabold">{line.qty} in cart</span>
                      <button
                        onClick={() => addOne(p)}
                        className="tap flex h-7 w-7 items-center justify-center rounded-full text-white shadow-xs"
                        style={{ background: "var(--km-primary)" }}
                        aria-label={`Add one ${p.name}`}
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        addOne(p);
                        showToast(`${p.name} added`);
                      }}
                      className="tap flex items-center justify-center gap-1 rounded-full py-2.5 text-xs font-extrabold text-white transition hover:brightness-110"
                      style={{ background: "var(--km-primary)" }}
                    >
                      <Plus className="h-3.5 w-3.5" /> Add to cart
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {restrictedCount > 0 && (
          <div className="mt-3 flex items-start gap-2.5 rounded-(--radius-md) bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              <strong>
                {restrictedCount} prescription item{restrictedCount > 1 ? "s are" : " is"}
              </strong>{" "}
              not shown on this shelf. Send a prescription or a consultation and the pharmacist will review{" "}
              {restrictedCount > 1 ? " them" : " it"} before anything is dispensed.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

/* ---------------- the request form ---------------- */

function ConsultForm({ store, mode }: { store: StoreBase; mode: "consult" | "prescription" }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [symptoms, setSymptoms] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ref, setRef] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/pharmacy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeId: store.id,
          kind: mode,
          name,
          phone,
          symptoms,
          image,
        }),
      });
      const json = await res.json();
      if (!json.ok) {
        setErr(json.error ?? "Could not send that request.");
        setBusy(false);
        return;
      }
      setRef(json.ref);
      setBusy(false);
    } catch {
      setErr("Network problem — nothing was sent.");
      setBusy(false);
    }
  };

  const pickFile = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 700_000) {
      setErr("That photo is too large — keep it under 700KB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setImage(String(reader.result));
    reader.readAsDataURL(file);
  };

  if (ref) {
    return (
      <Card className="p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
            <Check className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="font-display text-base font-extrabold">Request sent to the pharmacist</p>
            <p className="mt-1 text-sm leading-relaxed text-quiet">
              Your reference is{" "}
              <span className="price font-extrabold text-body">{ref}</span>. Keep it — quote it if you call
              the pharmacy. A pharmacist reviews requests in order and will call{" "}
              {phone || "you"} on {phone ? <span className="price">{phone}</span> : "your number"}.
            </p>
            <button
              onClick={() => {
                setRef(null);
                setSymptoms("");
                setImage(null);
              }}
              className="tap mt-3 text-xs font-extrabold"
              style={{ color: "var(--km-primary)" }}
            >
              Send another request
            </button>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-5">
      <p className="font-display text-base font-extrabold">
        {mode === "consult" ? "Ask the pharmacist" : "Send us your prescription"}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-quiet">
        {mode === "consult"
          ? "Tell us what is going on. The pharmacist reviews it and calls you back with what to take — no medicine is sold before that happens."
          : "Snap a clear photo of the script. The pharmacist checks it against our shelf and dispenses what is safe and in stock."}
      </p>

      <form onSubmit={submit} className="mt-4 space-y-3.5">
        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Your name">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Achieng Odhiambo"
              className={inputCls}
            />
          </Field>
          <Field label="Phone (for the callback)">
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/[^\d+]/g, ""))}
              inputMode="tel"
              placeholder="07xx xxx xxx"
              className={cn(inputCls, "price")}
            />
          </Field>
        </div>

        {mode === "consult" ? (
          <Field label="What is the problem?">
            <textarea
              value={symptoms}
              onChange={(e) => setSymptoms(e.target.value)}
              rows={3}
              placeholder="e.g. Fever and headache for two days, worse in the evening. I am not allergic to any medication I know of."
              className={inputCls}
            />
          </Field>
        ) : (
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">Prescription photo</p>
            {image ? (
              <div className="mt-1.5 flex items-center gap-3 rounded-(--radius-sm) border border-edge p-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image} alt="Your prescription" className="h-20 w-20 rounded-(--radius-sm) object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold">Photo attached</p>
                  <button
                    type="button"
                    onClick={() => setImage(null)}
                    className="tap mt-1 text-[11px] font-extrabold text-rose-600"
                  >
                    Remove and retake
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="tap mt-1.5 flex w-full items-center justify-center gap-2 rounded-(--radius-sm) border border-dashed border-line2 bg-surface2 px-4 py-6 text-sm font-extrabold text-body/70 transition hover:border-(--km-primary)/40"
              >
                <Camera className="h-4 w-4" /> Take or choose a photo
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => pickFile(e.target.files?.[0])}
            />
          </div>
        )}

        {err && (
          <p className="rounded-(--radius-sm) bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
            {err}
          </p>
        )}

        <Button type="submit" disabled={busy} size="lg" full>
          {busy ? (
            <>
              <Loader2 className="anim-spin h-4 w-4" /> Sending…
            </>
          ) : mode === "consult" ? (
            <>
              <Stethoscope className="h-4 w-4" /> Send to the pharmacist
            </>
          ) : (
            <>
              <Upload className="h-4 w-4" /> Send prescription for review
            </>
          )}
        </Button>
        <p className="text-[11px] leading-relaxed text-faint">
          This is a demo pharmacy. Nothing is dispensed without a pharmacist review, and in an emergency call
          your nearest hospital — not a chat box.
        </p>
      </form>
    </Card>
  );
}
