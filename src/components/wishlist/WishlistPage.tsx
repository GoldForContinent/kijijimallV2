"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Heart,
  ShoppingCart,
  Phone,
  MessageCircle,
  Store,
  Trash2,
  Eye,
  Share2,
  Check,
  X,
  Link2,
  Clock,
  BadgePercent,
  AlertTriangle,
  FileText,
} from "lucide-react";
import { useCart } from "@/components/cart/CartContext";
import { useWishlist, type WishItem } from "./WishlistContext";
import { SaveButton } from "./SaveButton";
import { Badge, Button, Card, EmptyState } from "@/components/ui";
import { PageHero } from "@/components/PageHero";
import { Img } from "@/components/Img";
import { ksh } from "@/lib/utils";

const KIND_LABEL: Record<string, string> = {
  product: "Shop items",
  deal: "Hot deals",
  listing: "Marketplace",
  house: "Houses",
};

const KIND_ORDER = ["product", "deal", "listing", "house"] as const;

export function WishlistPage() {
  const { items, remove, removeMany, clear, statuses } = useWishlist();
  const { add, setOpen } = useCart();

  const [rawSelected, setRawSelected] = useState<Set<string>>(new Set());

  /* selected keys that still exist (derived during render, no effect needed) */
  const existingKeys = useMemo(() => new Set(items.map((i) => i.key)), [items]);
  const selected = useMemo(
    () => new Set([...rawSelected].filter((k) => existingKeys.has(k))),
    [rawSelected, existingKeys]
  );

  const groups = useMemo(
    () =>
      KIND_ORDER.map((kind) => ({
        kind,
        list: items.filter((i) => i.kind === kind),
      })).filter((g) => g.list.length > 0),
    [items]
  );

  const visibleKeys = useMemo(() => items.map((i) => i.key), [items]);
  const allSelected = visibleKeys.length > 0 && visibleKeys.every((k) => selected.has(k));

  const toggleOne = (key: string) =>
    setRawSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const toggleAll = () =>
    setRawSelected(allSelected ? new Set() : new Set(visibleKeys));

  const moveSelectedToCart = () => {
    const mine = items.filter((i) => selected.has(i.key) && (i.kind === "product" || i.kind === "deal"));
    if (mine.length === 0) return;
    const storeId = mine[0].storeId;
    const sameStore = mine.filter((i) => i.storeId === storeId);
    for (const item of sameStore) {
      add({
        productId: item.productId ?? item.id,
        dealId: item.dealId,
        name: item.title,
        image: item.image,
        price: item.price,
        storeId: item.storeId ?? 0,
        storeSlug: item.storeSlug ?? "",
        storeName: item.storeName ?? "Store",
        minOrder: item.minOrder,
      });
    }
    setRawSelected(new Set());
    setOpen(true);
  };

  const removeSelected = () => {
    removeMany([...selected]);
    setRawSelected(new Set());
  };

  const dropCount = Object.values(statuses).filter(
    (s) => s.available && s.price !== undefined
  ).length;
  const goneCount = Object.values(statuses).filter((s) => !s.available).length;

  return (
    <div className="mx-auto max-w-6xl px-4">
      <PageHero
        className="mt-5"
        eyebrow="Saved for later"
        icon={<Heart className="h-3 w-3" />}
        title="My wishlist"
        sub="Everything you've saved, ready to buy, call, or book a viewing."
        meta={[{ icon: <Heart className="h-3.5 w-3.5" />, label: `${items.length} saved` }]}
        action={
          items.length > 0 ? (
            <Button onClick={clear} variant="outline" size="sm">
              <Trash2 className="h-3.5 w-3.5" /> Clear all
            </Button>
          ) : undefined
        }
      />

      {items.length === 0 ? (
        <EmptyState
          className="mt-10"
          icon={<Heart className="h-6 w-6" />}
          title="Nothing saved yet"
          sub="Tap the heart on any product, deal, listing or house and it lands here, ready when you are."
          action={
            <div className="flex flex-wrap justify-center gap-2.5">
              <Button href="/#stores" variant="ink">
                Browse stores
              </Button>
              <Button href="/marketplace" variant="outline">
                Marketplace
              </Button>
              <Button href="/housing" variant="outline">
                Houses
              </Button>
            </div>
          }
        />
      ) : (
        <div className="mt-8 space-y-6 pb-6">
          {(dropCount > 0 || goneCount > 0) && (
            <div className="flex flex-wrap items-center gap-2">
              {dropCount > 0 && (
                <Badge tone="positive">
                  <BadgePercent className="h-3 w-3" /> {dropCount} price {dropCount === 1 ? "drop" : "drops"}
                </Badge>
              )}
              {goneCount > 0 && (
                <Badge tone="warn">
                  <AlertTriangle className="h-3 w-3" /> {goneCount} unavailable
                </Badge>
              )}
            </div>
          )}

          {/* ---------- selection bar ---------- */}
          {selected.size > 0 && (
            <div className="anim-fade-up sticky top-3 z-20 flex flex-wrap items-center gap-2 rounded-full border border-edge bg-surface/95 px-4 py-2 shadow-md backdrop-blur-sm">
              <span className="text-xs font-extrabold">{selected.size} selected</span>
              <span className="h-4 w-px bg-edge" aria-hidden />
              <button onClick={toggleAll} className="tap text-xs font-bold text-quiet transition hover:text-body">
                {allSelected ? "Deselect all" : "Select all"}
              </button>
              <button onClick={moveSelectedToCart} className="tap inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold text-white" style={{ background: "var(--km-primary)" }}>
                <ShoppingCart className="h-3.5 w-3.5" /> Add selected to cart
              </button>
              <button onClick={removeSelected} className="tap inline-flex items-center gap-1.5 rounded-full border border-edge px-3.5 py-1.5 text-xs font-extrabold text-danger transition hover:border-danger/40">
                <Trash2 className="h-3.5 w-3.5" /> Remove
              </button>
              <button onClick={() => setRawSelected(new Set())} className="tap text-xs font-bold text-quiet transition hover:text-body">
                Cancel
              </button>
            </div>
          )}

          <SelectionBulkBar items={items} add={add} setOpen={setOpen} />

          {/* ---------- groups ---------- */}
          {groups.map(({ kind, list }) => (
            <section key={kind} aria-label={KIND_LABEL[kind]}>
              <div className="mb-3.5 flex items-center gap-3">
                <h2 className="font-display text-lg font-extrabold">{KIND_LABEL[kind]}</h2>
                <span className="tint rounded-full px-2 py-0.5 text-[11px] font-extrabold">{list.length}</span>
                <span className="h-px flex-1 bg-edge" />
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-quiet">
                  <input
                    type="checkbox"
                    checked={list.length > 0 && list.every((i) => selected.has(i.key))}
                    onChange={(e) => {
                      setRawSelected((prev) => {
                        const next = new Set(prev);
                        if (e.target.checked) list.forEach((i) => next.add(i.key));
                        else list.forEach((i) => next.delete(i.key));
                        return next;
                      });
                    }}
                    className="h-4 w-4"
                    style={{ accentColor: "var(--km-primary)" }}
                  />
                  Select group
                </label>
              </div>
              <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((it) => (
                  <WishRow
                    key={it.key}
                    item={it}
                    selected={selected.has(it.key)}
                    onToggleSelect={() => toggleOne(it.key)}
                    onRemove={() => remove(it.key)}
                    onAddCart={add}
                    onOpenCart={() => setOpen(true)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function SelectionBulkBar({
  items,
  add,
  setOpen,
}: {
  items: WishItem[];
  add: ReturnType<typeof useCart>["add"];
  setOpen: (v: boolean) => void;
}) {
  const storeGroups = useMemo(() => {
    const buyable = items.filter((i) => i.kind === "product" || i.kind === "deal");
    const map = new Map<string, { name: string; list: WishItem[] }>();
    for (const it of buyable) {
      const name = it.storeName ?? "Store";
      const entry = map.get(name) ?? { name, list: [] };
      entry.list.push(it);
      map.set(name, entry);
    }
    return [...map.values()].sort((a, b) => b.list.length - a.list.length);
  }, [items]);

  if (storeGroups.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-(--radius-md) border border-edge bg-surface p-3">
      <span className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">Add a whole shop order:</span>
      {storeGroups.map((g) => (
        <button
          key={g.name}
          onClick={() => {
            for (const item of g.list) {
              add({
                productId: item.productId ?? item.id,
                dealId: item.dealId,
                name: item.title,
                image: item.image,
                price: item.price,
                storeId: item.storeId ?? 0,
                storeSlug: item.storeSlug ?? "",
                storeName: item.storeName ?? "Store",
                minOrder: item.minOrder,
              });
            }
            setOpen(true);
          }}
          className="tap inline-flex items-center gap-1.5 rounded-full border border-edge px-3.5 py-1.5 text-xs font-extrabold transition hover:border-(--km-primary)/40"
        >
          <Store className="h-3.5 w-3.5" /> {g.name} · {g.list.length}
        </button>
      ))}
    </div>
  );
}

function WishRow({
  item,
  selected,
  onToggleSelect,
  onRemove,
  onAddCart,
  onOpenCart,
}: {
  item: WishItem;
  selected: boolean;
  onToggleSelect: () => void;
  onRemove: () => void;
  onAddCart: ReturnType<typeof useCart>["add"];
  onOpenCart: () => void;
}) {
  const { statuses } = useWishlist();
  const status = statuses[item.key];
  const isBuyable = item.kind === "product" || item.kind === "deal";
  const unavailable = status && !status.available;
  const dropped = status?.available && status.price !== undefined && status.price < item.price;

  const [shareState, setShareState] = useState<{
    url: string | null;
    copied: boolean;
    busy: boolean;
    error: string | null;
  }>({ url: null, copied: false, busy: false, error: null });

  const shareMessage = `${item.title} at ${ksh(status?.price ?? item.price)}${item.kind === "house" ? "/mo" : ""}${shareState.url ? `\n${shareState.url}` : ""}`;

  const share = async () => {
    setShareState((s) => ({ ...s, busy: true, error: null }));
    try {
      const res = await fetch("/api/wishlist/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: [item] }),
      });
      const json = await res.json();
      if (!json.ok) {
        setShareState({ url: null, copied: false, busy: false, error: json.error ?? "Could not create a share link." });
        return;
      }
      const url = `${window.location.origin}${json.data.url}`;
      setShareState({ url, copied: false, busy: false, error: null });
      try {
        await navigator.clipboard.writeText(url);
        setShareState((s) => ({ ...s, copied: true }));
        setTimeout(() => setShareState((s) => ({ ...s, copied: false })), 2000);
      } catch {
        /* clipboard unavailable */
      }
    } catch {
      setShareState({ url: null, copied: false, busy: false, error: "Network problem." });
    }
  };

  const addToCart = () => {
    onAddCart({
      productId: item.productId ?? item.id,
      dealId: item.dealId,
      name: item.title,
      image: item.image,
      price: status?.price ?? item.price,
      storeId: item.storeId ?? 0,
      storeSlug: item.storeSlug ?? "",
      storeName: item.storeName ?? "Store",
      minOrder: item.minOrder,
    });
    onOpenCart();
  };

  return (
    <Card
      as="article"
      hover
      className={
        "anim-fade-up group flex flex-col overflow-hidden " +
        (unavailable ? "opacity-75" : "") +
        (selected ? " outline outline-2 outline-[var(--km-primary)]/50" : "")
      }
    >
      <div className="relative">
        <Link href={detailHref(item)} className="block tap">
          <Img src={item.image} alt={item.title} className="h-40" zoom />
        </Link>
        <div className="absolute right-2 top-2 flex items-center gap-1.5">
          <button
            onClick={onToggleSelect}
            aria-pressed={selected}
            aria-label={`Select ${item.title}`}
            className={
              "tap flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-sm transition " +
              (selected
                ? "bg-[var(--km-primary)] text-white"
                : "bg-white/85 text-body hover:bg-white dark:bg-white/10")
            }
          >
            {selected ? <Check className="h-4 w-4" /> : <span className="h-3 w-3 rounded-full border border-current" />}
          </button>
          <SaveButton
            overlay
            draft={{
              kind: item.kind,
              id: item.id,
              title: item.title,
              image: item.image,
              price: item.price,
              subtitle: item.subtitle,
              storeSlug: item.storeSlug,
              storeName: item.storeName,
              storeId: item.storeId,
              minOrder: item.minOrder,
              dealId: item.dealId,
              productId: item.productId,
              sellerName: item.sellerName,
              sellerPhone: item.sellerPhone,
              landlordName: item.landlordName,
              landlordPhone: item.landlordPhone,
            }}
          />
        </div>
        {item.kind === "deal" && !unavailable && (
          <div className="absolute left-2 top-2">
            <Badge tone="accent">Deal</Badge>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <Link href={detailHref(item)} className="tap">
          <p className="truncate text-sm font-extrabold">{item.title}</p>
        </Link>
        {item.subtitle && (
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-quiet">
            <Store className="h-3 w-3 shrink-0" /> {item.subtitle}
          </p>
        )}

        {status?.endsAt && !unavailable && (
          <p className="mt-1 flex items-center gap-1 text-[11px] font-bold text-quiet">
            <Clock className="h-3 w-3" /> Deal ends {new Date(status.endsAt).toLocaleDateString()}
          </p>
        )}

        <div className="price mt-2 flex items-baseline gap-2">
          <span className="text-base font-extrabold">
            {ksh(status?.price ?? item.price)}
            {item.kind === "house" && <span className="text-xs font-bold text-quiet">/mo</span>}
          </span>
          {dropped && (
            <span className="text-xs font-bold text-quiet line-through">{ksh(item.price)}</span>
          )}
          {dropped && (
            <Badge tone="positive">
              <BadgePercent className="h-3 w-3" /> Price dropped
            </Badge>
          )}
        </div>

        {unavailable && (
          <p className="mt-2 flex items-center gap-1.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
            <AlertTriangle className="h-3.5 w-3.5" /> {status.reason ?? "Unavailable"}. Tap the trash to remove
          </p>
        )}

        {/* per-item share box */}
        {shareState.url && (
          <div className="anim-fade-up mt-3 rounded-(--radius-md) border border-edge bg-mist/50 p-3">
            <div className="flex items-center gap-2">
              <button
                className="tap flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-quiet transition hover:text-body"
                onClick={() => setShareState((s) => ({ ...s, url: null }))}
                aria-label="Close share"
              >
                <X className="h-3.5 w-3.5" />
              </button>
              <p className="min-w-0 flex-1 truncate text-[11px] font-bold">{shareState.url}</p>
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(shareState.url!);
                    setShareState((s) => ({ ...s, copied: true }));
                    setTimeout(() => setShareState((s) => ({ ...s, copied: false })), 2000);
                  } catch {
                    /* clipboard unavailable */
                  }
                }}
                className="tap inline-flex shrink-0 items-center gap-1 rounded-full border border-edge bg-surface px-2.5 py-1 text-[10px] font-extrabold transition hover:border-(--km-primary)/40"
              >
                {shareState.copied ? <Check className="h-3 w-3" /> : <Link2 className="h-3 w-3" />}
                {shareState.copied ? "Copied" : "Copy"}
              </button>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(shareMessage)}`}
                target="_blank"
                rel="noreferrer"
                className="tap inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-extrabold text-white transition hover:brightness-110"
                style={{ background: "var(--km-primary)" }}
              >
                <MessageCircle className="h-3 w-3" /> WhatsApp
              </a>
              <a
                href={`sms:?&body=${encodeURIComponent(shareMessage)}`}
                className="tap inline-flex items-center gap-1 rounded-full border border-edge bg-surface px-2.5 py-1 text-[10px] font-extrabold transition hover:border-(--km-primary)/40"
              >
                <FileText className="h-3 w-3" /> Message
              </a>
            </div>
          </div>
        )}
        {shareState.error && (
          <p className="mt-2 text-[11px] font-bold text-rose-600 dark:text-rose-400">{shareState.error}</p>
        )}

        <div className="mt-auto flex items-center gap-2 pt-4">
          {isBuyable && !unavailable && (
            <button
              onClick={addToCart}
              className="tap flex flex-1 items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-extrabold text-white transition hover:brightness-110"
              style={{ background: "var(--km-primary)" }}
            >
              <ShoppingCart className="h-3.5 w-3.5" /> Add to cart
            </button>
          )}

          {item.kind === "listing" && item.sellerPhone && !unavailable && (
            <>
              <a
                href={`tel:${item.sellerPhone}`}
                className="tap flex flex-1 items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-extrabold text-white transition hover:brightness-110"
                style={{ background: "var(--km-primary)" }}
              >
                <Phone className="h-3.5 w-3.5" /> Call seller
              </a>
              <a
                href={`https://wa.me/${item.sellerPhone.replace(/^0/, "254")}?text=${encodeURIComponent(
                  `Hi, is the ${item.title} still available?`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="tap flex flex-1 items-center justify-center gap-1.5 rounded-full border border-edge py-2.5 text-xs font-extrabold transition hover:border-(--km-primary)/40"
              >
                <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
              </a>
            </>
          )}

          {item.kind === "house" && !unavailable && (
            <Button href={`/housing/${item.id}`} full size="sm" className="flex-1">
              <Eye className="h-3.5 w-3.5" /> Request viewing
            </Button>
          )}

          <button
            onClick={share}
            disabled={shareState.busy}
            aria-label={`Share ${item.title}`}
            className="tap flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-edge text-quiet transition hover:border-(--km-primary)/40 hover:text-body disabled:opacity-60"
          >
            {shareState.busy ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            ) : (
              <Share2 className="h-4 w-4" />
            )}
          </button>

          <button
            onClick={onRemove}
            aria-label={`Remove ${item.title} from wishlist`}
            className="tap flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-edge text-quiet transition hover:border-danger/40 hover:text-danger"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </Card>
  );
}

function detailHref(item: WishItem): string {
  if (item.kind === "house") return `/housing/${item.id}`;
  if (item.kind === "listing") return "/marketplace";
  if (item.storeSlug) return `/store/${item.storeSlug}`;
  return "/#stores";
}
