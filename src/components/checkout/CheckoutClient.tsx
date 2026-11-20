"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Smartphone,
  Truck,
  MapPin,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  ShoppingBag,
  PackageCheck,
  CreditCard,
  X,
} from "lucide-react";
import { useCart } from "../cart/CartContext";
import { ksh, cn } from "@/lib/utils";
import { Confetti } from "../Confetti";
import { Img } from "../Img";
import { Button, Card, EmptyState, Field, inputCls } from "../ui";
import type { StorePaymentDetails } from "@/lib/storePayment";

type PayMethod = "vendor" | "delivery";

export function CheckoutClient({
  prefill,
  payOnDeliveryEnabled,
}: {
  prefill: { name: string; phone: string } | null;
  payOnDeliveryEnabled: boolean;
}) {
  const { lines, subtotal, firstLine, clear } = useCart();
  const params = useSearchParams();
  const fromStore = params.get("from") ?? "";

  const [name, setName] = useState(prefill?.name ?? "");
  const [phone, setPhone] = useState(prefill?.phone ?? "");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [dropOffLat, setDropOffLat] = useState("");
  const [dropOffLng, setDropOffLng] = useState("");
  const [payMethod, setPayMethod] = useState<PayMethod>("vendor");
  const [paymentRef, setPaymentRef] = useState("");
  const [paymentState, setPaymentState] = useState<{
    slug: string;
    details: StorePaymentDetails | null;
  } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [review, setReview] = useState(false);
  const [phase, setPhase] = useState<"form" | "placing" | "done">("form");
  const [placed, setPlaced] = useState<{
    id: number;
    orderNo: string;
    total: number;
    token: string;
  } | null>(null);

  const storeSlug = firstLine?.storeSlug ?? "";
  const currentPayment = paymentState?.slug === storeSlug ? paymentState : null;
  const payment = currentPayment?.details ?? null;
  const paymentLoading = Boolean(storeSlug) && !currentPayment;

  useEffect(() => {
    if (!storeSlug) return;
    let cancelled = false;
    fetch(`/api/store/${encodeURIComponent(storeSlug)}/payment`, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        return data.ok ? (data.payment as StorePaymentDetails) : null;
      })
      .then((details) => {
        if (!cancelled) setPaymentState({ slug: storeSlug, details });
      })
      .catch(() => {
        if (!cancelled) setPaymentState({ slug: storeSlug, details: null });
      });
    return () => {
      cancelled = true;
    };
  }, [storeSlug]);

  if (lines.length === 0 && phase !== "done") {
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
  const deliverySelected = payMethod === "delivery" && payOnDeliveryEnabled;
  const reference = paymentRef.trim().toUpperCase();

  const validate = () => {
    if (!name.trim() || name.trim().length < 2) return "Please enter your full name.";
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 9 || digits.length > 12)
      return "Please enter a valid phone number, e.g. 0722 123 456.";
    if (!address.trim()) return "Where should the rider deliver? Add an address or landmark.";
    if (belowMin) return `Minimum order at ${firstLine?.storeName} is ${ksh(minOrder)}.`;
    if (!deliverySelected) {
      if (paymentLoading) return "Payment details are still loading. Please wait.";
      if (!payment?.ready) return `${firstLine?.storeName ?? "This store"} has not added payment details yet.`;
      if (reference.length < 4 || reference.length > 40)
        return "Enter the M-Pesa code or bank reference from your payment message.";
    }
    return null;
  };

  const openReview = () => {
    const problem = validate();
    setErr(problem);
    if (!problem) setReview(true);
  };

  const sendOrder = async () => {
    setErr(null);
    setPhase("placing");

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
          paymentMethod: deliverySelected ? "cod" : (payment?.method ?? "mpesa"),
          paymentReference: deliverySelected ? "" : reference,
          payOnDelivery: deliverySelected,
        }),
      });
      const data = await res.json();
      if (!data.ok) {
        setPhase("form");
        setReview(false);
        setErr(data.error ?? "Something went wrong placing your order.");
        return;
      }
      setPlaced({ id: data.id, orderNo: data.orderNo, total: data.total, token: data.token });
      setPhase("done");
      setReview(false);
      clear();
    } catch {
      setPhase("form");
      setReview(false);
      setErr("Network error. Check your connection and try again.");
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
          Order <strong className="price text-body/80">{placed.orderNo}</strong> · {ksh(placed.total)}
          {" "}· {deliverySelected ? "pay on delivery" : "payment code recorded"}
        </p>
        <p className="mt-2 max-w-sm text-xs leading-relaxed text-quiet">
          {deliverySelected ? (
            <>Pay {firstLine?.storeName ?? "the vendor"} or the rider when your order arrives.</>
          ) : (
            <>
              We have your payment code, <strong className="price text-body/80">{reference}</strong>. The vendor checks
              their statement before accepting the order.
            </>
          )}
        </p>
        <div className="tint mt-5 flex items-center gap-2.5 rounded-(--radius-md) px-5 py-4 text-sm font-bold">
          <PackageCheck className="h-4 w-4" />
          Delivery code
          <span className="text-xs font-semibold opacity-70">Shown on your tracking page</span>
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
        <ArrowLeft className="h-4 w-4" /> Back to {firstLine?.storeName || fromStore || "home"}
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
          <span className="text-quiet">Goods total</span>
          <span className="price text-base font-extrabold">{ksh(subtotal)}</span>
        </div>
        <p className="mt-2 text-[11px] text-quiet">
          Delivery fee is confirmed by the store at order time and is shown again before you send the order.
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

      {payOnDeliveryEnabled ? (
        <div className="grid gap-2.5 sm:grid-cols-2">
          <PayCard
            active={payMethod === "vendor"}
            onClick={() => setPayMethod("vendor")}
            icon={<Smartphone className="h-5 w-5" />}
            title="Pay the vendor now"
            sub="Use the details below, then enter the payment code"
          />
          <PayCard
            active={payMethod === "delivery"}
            onClick={() => setPayMethod("delivery")}
            icon={<Truck className="h-5 w-5" />}
            title="Pay on delivery"
            sub="Pay the vendor or rider when your order arrives"
          />
        </div>
      ) : (
        <PayCard
          active
          icon={<Smartphone className="h-5 w-5" />}
          title="Pay the vendor now"
          sub="Send money directly to the store, then enter the payment code"
        />
      )}

      {!deliverySelected && (
        <Card className="mt-3 p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full tint">
              <CreditCard className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold">Pay {firstLine?.storeName}</p>
              {paymentLoading ? (
                <p className="mt-1 flex items-center gap-2 text-xs text-quiet">
                  <Loader2 className="anim-spin h-3.5 w-3.5" /> Loading payment details…
                </p>
              ) : payment?.ready ? (
                <>
                  <p className="mt-1 text-xs text-quiet">
                    Send <strong className="price text-body">{ksh(subtotal)}</strong> for your goods to this {payment.label}:
                  </p>
                  <p className="price mt-2 rounded-(--radius-sm) border border-edge bg-surface2 px-3 py-2 text-sm font-extrabold">
                    {payment.payTo}
                  </p>
                  {payment.instructions && (
                    <p className="mt-2 text-[11px] leading-relaxed text-quiet">{payment.instructions}</p>
                  )}
                  <p className="mt-2 text-[10px] text-faint">
                    PataKaribu does not receive this payment. The delivery fee is settled with your rider.
                  </p>
                </>
              ) : (
                <p className="mt-1 text-xs font-bold text-amber-700 dark:text-amber-300">
                  This store has not added payment details yet. Please choose another store or contact them.
                </p>
              )}
            </div>
          </div>

          <div className="mt-4">
            <Field label="Payment confirmation code">
              <input
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value.slice(0, 40))}
                placeholder="M-Pesa code or bank reference"
                className={cn(inputCls, "price font-bold uppercase")}
              />
            </Field>
            <p className="mt-1.5 text-[11px] leading-relaxed text-quiet">
              Copy the code from your payment message. The vendor checks it in their statement before accepting your order.
            </p>
          </div>
        </Card>
      )}

      {deliverySelected && (
        <p className="mt-2 text-[11px] leading-relaxed text-quiet">
          Your order will stay with the vendor until they confirm that payment was received.
        </p>
      )}

      {err && (
        <p className="mt-4 flex items-center gap-2 rounded-(--radius-md) bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
          <AlertTriangle className="h-4 w-4 shrink-0" /> {err}
        </p>
      )}
      {belowMin && !err && (
        <p className="mt-4 flex items-center gap-2 rounded-(--radius-md) bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
          <AlertTriangle className="h-4 w-4 shrink-0" /> Minimum order is {ksh(minOrder)}. Please add a bit more.
        </p>
      )}

      <Button
        onClick={openReview}
        size="lg"
        full
        disabled={paymentLoading && !deliverySelected}
        className="mt-5 py-4 text-base"
      >
        Review order · {ksh(subtotal)} + delivery
      </Button>
      <p className="mt-3 pb-4 text-center text-[11px] text-quiet">
        You will see every detail again before the order is sent.
      </p>

      {review && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/60 p-0 sm:items-center sm:p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="review-title"
            className="anim-pop max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-(--radius-lg) bg-surface p-5 shadow-2xl sm:rounded-(--radius-lg)"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">Final check</p>
                <h2 id="review-title" className="font-display mt-1 text-xl font-extrabold">Check your details</h2>
              </div>
              <button
                onClick={() => setReview(false)}
                aria-label="Close review"
                className="tap rounded-full p-1.5 text-quiet hover:bg-mist"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-quiet">
              Check these details before sending the order. If anything is wrong, go back and change it.
            </p>

            <div className="mt-4 space-y-3 rounded-(--radius-md) border border-edge bg-surface2 p-4 text-sm">
              <ReviewRow label="Store" value={firstLine?.storeName ?? ""} />
              <ReviewRow label="Full name" value={name.trim()} />
              <ReviewRow label="Phone" value={phone.trim()} />
              <ReviewRow label="Delivery address" value={address.trim()} />
              <ReviewRow label="Goods total" value={ksh(subtotal)} />
              <ReviewRow
                label="Payment"
                value={deliverySelected ? "Pay on delivery" : `Code ${reference}`}
              />
              {notes.trim() && <ReviewRow label="Notes" value={notes.trim()} />}
            </div>

            <p className="mt-3 text-[11px] leading-relaxed text-quiet">
              The delivery fee is confirmed by {firstLine?.storeName ?? "the store"} when they accept the order.
            </p>

            <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
              <Button onClick={() => setReview(false)} variant="outline" size="lg" full>
                Edit details
              </Button>
              <Button onClick={sendOrder} size="lg" full disabled={phase === "placing"}>
                {phase === "placing" ? (
                  <>
                    <Loader2 className="anim-spin h-5 w-5" /> Sending…
                  </>
                ) : (
                  <>Send order</>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="shrink-0 text-xs text-quiet">{label}</span>
      <span className="min-w-0 text-right text-xs font-bold break-words">{value}</span>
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
