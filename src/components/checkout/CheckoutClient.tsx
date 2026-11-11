"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Smartphone,
  MapPin,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  ShoppingBag,
  PackageCheck,
} from "lucide-react";
import { useCart } from "../cart/CartContext";
import { ksh, cn } from "@/lib/utils";
import { Confetti } from "../Confetti";
import { Img } from "../Img";
import { Button, Card, EmptyState, Field, inputCls } from "../ui";

type Pay = "mpesa";

export function CheckoutClient({ prefill }: { prefill: { name: string; phone: string } | null }) {
  const { lines, subtotal, firstLine, clear } = useCart();
  const router = useRouter();
  const params = useSearchParams();
  const fromStore = params.get("from") ?? "";

  const [name, setName] = useState(prefill?.name ?? "");
  const [phone, setPhone] = useState(prefill?.phone ?? "");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [dropOffLat, setDropOffLat] = useState("");
  const [dropOffLng, setDropOffLng] = useState("");
  const [pay, setPay] = useState<Pay>("mpesa");
  const [err, setErr] = useState<string | null>(null);
  const [phase, setPhase] = useState<"form" | "stkp" | "paid" | "done" | "error">("form");
  const [placed, setPlaced] = useState<{
    id: number;
    orderNo: string;
    total: number;
    token: string;
  } | null>(null);

  if (lines.length === 0 && phase !== "done" && phase !== "paid") {
    return (
      <div className="mt-16">
        <EmptyState
          icon={<ShoppingBag className="h-6 w-6" />}
          title="Your basket is empty"
          sub="Add items from a store first, then come back here to check out."
          action={
            <Button href="/#stores" variant="ink" size="lg">
              Browse stores
            </Button>
          }
        />
      </div>
    );
  }

  const minOrder = firstLine?.minOrder ?? 0;
  const belowMin = subtotal < minOrder;

  const place = async () => {
    setErr(null);
    if (!name.trim() || name.trim().length < 2) return setErr("Please enter your name.");
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 9 || digits.length > 12)
      return setErr("Please enter a valid phone number, e.g. 0722 123 456.");
    if (!address.trim()) return setErr("Where should the rider deliver? Add an address or landmark.");
    if (belowMin) return setErr(`Minimum order at ${firstLine?.storeName} is ${ksh(minOrder)}.`);

    if (pay === "mpesa") setPhase("stkp");

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: lines.map((l) => ({
            productId: l.productId,
            dealId: l.dealId,
            qty: l.qty,
            options: l.options,
            storeSlug: l.storeSlug,
            storeName: l.storeName,
          })),
          customerName: name.trim(),
          customerPhone: phone.trim(),
          address: address.trim(),
          notes: notes.trim(),
          dropOffLat: dropOffLat.trim() || null,
          dropOffLng: dropOffLng.trim() || null,
          paymentMethod: pay,
        }),
      });
      const data = await res.json();
      if (!data.ok) {
        setPhase("form");
        setErr(data.error ?? "Something went wrong placing your order.");
        return;
      }
      setPlaced({ id: data.id, orderNo: data.orderNo, total: data.total, token: data.token });
      if (pay === "mpesa") {
        setPhase("paid");
        setTimeout(() => setPhase("done"), 1900);
      } else {
        setPhase("done");
      }
      clear();
    } catch {
      setPhase("form");
      setErr("Network error — check your connection and try again.");
    }
  };

  /* ---------- success screen ---------- */
  if (phase === "done" && placed) {
    return (
      <div className="mt-12 flex flex-col items-center text-center">
        <Confetti />
        <span className="anim-pop flex h-20 w-20 items-center justify-center rounded-full tint">
          <CheckCircle2 className="h-11 w-11" />
        </span>
        <h1 className="font-display mt-5 text-2xl font-extrabold tracking-tight md:text-3xl">Asante, order in!</h1>
        <p className="mt-2 text-sm text-quiet">
          Order <strong className="price text-body/80">{placed.orderNo}</strong> · {ksh(placed.total)}{" "}
          {pay === "mpesa" ? "· M-Pesa paid" : "· pay on delivery"}
        </p>
        <div className="tint mt-5 flex items-center gap-2.5 rounded-(--radius-md) px-5 py-4 text-sm font-bold">
          <PackageCheck className="h-4 w-4" />
          Delivery code
          <span className="text-xs font-semibold opacity-70">— shown on your tracking page</span>
        </div>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Button href={`/order/${placed.id}?t=${encodeURIComponent(placed.token)}`} size="lg">
            <MapPin className="h-4 w-4" /> Track my order
          </Button>
          <Button href="/" variant="outline" size="lg">
            Keep shopping
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-8">
      <Link
        href={fromStore ? `/store/${fromStore}` : "/"}
        className="inline-flex items-center gap-1.5 text-sm font-bold text-quiet transition hover:text-body"
      >
        <ArrowLeft className="h-4 w-4" /> Back to {fromStore || "home"}
      </Link>
      <h1 className="font-display mt-4 text-2xl font-extrabold tracking-tight md:text-3xl">Checkout</h1>
      <p className="mt-1 text-sm text-quiet">
        Shopping at <strong className="text-body/80">{firstLine?.storeName}</strong>
      </p>

      {/* basket summary */}
      <Card className="mt-6 p-5">
        <p className="eyebrow">Your basket</p>
        <ul className="mt-3 divide-y divide-edge">
          {lines.map((l) => (
            <li key={l.key} className="flex items-center gap-3.5 py-3">
              <Img src={l.image} alt={l.name} className="h-12 w-12 shrink-0 rounded-(--radius-sm)" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{l.name}</p>
                {l.options && <p className="truncate text-[11px] text-quiet">{l.options}</p>}
              </div>
              <span className="shrink-0 text-xs font-bold text-quiet">×{l.qty}</span>
              <span className="price w-20 shrink-0 text-right text-sm font-extrabold">{ksh(l.price * l.qty)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-1 flex items-center justify-between border-t border-edge pt-3.5 text-sm">
          <span className="text-quiet">Subtotal</span>
          <span className="price text-base font-extrabold">{ksh(subtotal)}</span>
        </div>
        <p className="mt-2 text-[11px] text-quiet">
          Delivery fee is confirmed by the store at order time (zone bands apply).
        </p>
      </Card>

      {/* delivery form */}
      <Card className="mt-4 space-y-4 p-5">
        <p className="eyebrow">Delivery details</p>
        <Field label="Full name">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Achieng Omondi"
            className={inputCls}
          />
        </Field>
        <Field label="Phone (rider calls you)">
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            inputMode="tel"
            placeholder="0722 123 456"
            className={inputCls}
          />
        </Field>
        <Field label="Delivery address / landmark">
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Block C, near the kiosk"
            className={inputCls}
          />
        </Field>
        <Field label="Order notes (optional)">
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Call when you reach the gate"
            className={inputCls}
          />
        </Field>
        <details className="mt-3 rounded-(--radius-md) border border-edge bg-surface p-3">
          <summary className="text-[11px] font-extrabold cursor-pointer text-body">Pin your exact drop-off spot (optional)</summary>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <Field label="Latitude">
              <input
                type="number"
                step="any"
                value={dropOffLat}
                onChange={(e) => setDropOffLat(e.target.value)}
                placeholder="-1.2921"
                className={inputCls}
              />
            </Field>
            <Field label="Longitude">
              <input
                type="number"
                step="any"
                value={dropOffLng}
                onChange={(e) => setDropOffLng(e.target.value)}
                placeholder="36.8219"
                className={inputCls}
              />
            </Field>
          </div>
          <p className="mt-2 text-[10px] text-quiet">
            Leave blank to use your address above. The rider will see this pin on their tracking map.
          </p>
        </details>
      </Card>

      {/* payment */}
      <p className="eyebrow mt-6 mb-2.5">Payment</p>
      <PayCard
        active={pay === "mpesa"}
        icon={<Smartphone className="h-5 w-5" />}
        title="M-Pesa STK Push"
        sub="Instant · vendor till"
      />

      {err && (
        <p className="mt-4 flex items-center gap-2 rounded-(--radius-md) bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
          <AlertTriangle className="h-4 w-4 shrink-0" /> {err}
        </p>
      )}
      {belowMin && !err && (
        <p className="mt-4 flex items-center gap-2 rounded-(--radius-md) bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
          <AlertTriangle className="h-4 w-4 shrink-0" /> Minimum order {ksh(minOrder)} — add a bit more.
        </p>
      )}

      <Button
        onClick={place}
        size="lg"
        full
        disabled={phase === "stkp" || phase === "paid"}
        className="mt-5 py-4 text-base"
      >
        {phase === "stkp" || phase === "paid" ? (
          <>
            <Loader2 className="anim-spin h-5 w-5" /> Processing…
          </>
        ) : pay === "mpesa" ? (
          <>Place order · send STK push</>
        ) : (
          <>Place order · {ksh(subtotal)} + delivery</>
        )}
      </Button>
      <p className="mt-3 pb-4 text-center text-[11px] text-quiet">
        By ordering you agree to meet the rider at your gate and verify the delivery code.
      </p>

      {/* STK push simulation */}
      {phase === "stkp" && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/60 p-6 backdrop-blur-sm">
          <div className="anim-pop w-full max-w-sm rounded-(--radius-lg) bg-surface p-7 text-center shadow-2xl">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full tint">
              <Smartphone className="anim-pulse-soft h-8 w-8" />
            </span>
            <h3 className="font-display mt-4 text-lg font-extrabold">STK push sent</h3>
            <p className="mt-1.5 text-sm text-quiet">
              Approve the payment on <strong className="text-body/80">{phone || "your phone"}</strong>…
            </p>
            <div className="mt-4 flex items-center justify-center gap-2 text-xs font-bold text-quiet">
              <Loader2 className="anim-spin h-4 w-4" /> Waiting for M-Pesa callback
            </div>
          </div>
        </div>
      )}
      {phase === "paid" && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/60 p-6 backdrop-blur-sm">
          <div className="anim-pop w-full max-w-sm rounded-(--radius-lg) bg-surface p-7 text-center shadow-2xl">
            <CheckCircle2 className="mx-auto h-14 w-14" style={{ color: "var(--km-primary)" }} />
            <h3 className="font-display mt-3 text-lg font-extrabold">Payment received</h3>
            <p className="mt-1.5 text-sm text-quiet">M-Pesa confirmed · receipt saved to your order</p>
          </div>
        </div>
      )}
    </div>
  );
}

function PayCard({
  active,
  onClick,
  icon,
  title,
  sub,
}: {
  active: boolean;
  onClick?: () => void;
  icon: React.ReactNode;
  title: string;
  sub: string;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "tap flex flex-col items-start gap-1.5 rounded-(--radius-lg) border-2 bg-surface p-4 text-left transition",
        active ? "shadow-md" : "border-edge hover:border-(--km-primary)/30"
      )}
      style={active ? { borderColor: "var(--km-primary)" } : undefined}
    >
      <span
        className={cn("flex h-9 w-9 items-center justify-center rounded-full transition")}
        style={active ? { background: "var(--km-primary)", color: "white" } : { background: "var(--km-edge)" }}
      >
        {icon}
      </span>
      <span className="mt-1 text-sm font-extrabold">{title}</span>
      <span className="text-[11px] text-quiet">{sub}</span>
    </button>
  );
}
