"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Phone,
  MessageCircle,
  Flag,
  Plus,
  ShieldCheck,
  X,
  Loader2,
  CheckCircle2,
  BadgeCheck,
  MapPin,
  BedDouble,
  Bath,
  Camera,
  ArrowRight,
  Building2,
} from "lucide-react";
import { Img } from "../Img";
import { MarketplaceListingCard } from "@/components/marketplace/MarketplaceListingCard";
import { PageHero } from "@/components/PageHero";
import { SaveButton } from "../wishlist/SaveButton";
import { ksh, timeAgo, cn } from "@/lib/utils";
import { MAX_HOUSE_PHOTOS_ON_POST } from "@/lib/housingPhotos";
import { LISTING_PHOTO_TARGET_BYTES, MAX_LISTING_PHOTOS } from "@/lib/listingPhotoLimits";
import type { MarketplaceCategoryOption } from "@/lib/marketplace-taxonomy-core";
import {
  Badge,
  Button,
  Card,
  Field,
  Notice,
  OverlayBadge,
  PageHead,
  Skeleton,
  Toast,
  inputCls,
} from "../ui";

/* ---------------- shared types ---------------- */

export interface Listing {
  id: number;
  title: string;
  description: string | null;
  price: number;
  category: string;
  condition: string;
  image: string | null;
  sellerName: string;
  sellerPhone: string;
  isNegotiable: boolean;
  categoryId?: number | null;
  attributes?: Record<string, string>;
  boosted?: boolean;
  likeCount?: number;
  /* services share this table but read as providers, not products */
  kind?: "item" | "service";
  rateNote?: string | null;
  createdAt: string;
}

export interface House {
  id: number;
  title: string;
  description: string | null;
  image: string | null;
  listingType?: "rent" | "stay";
  rent: number;
  nightlyRate?: number | null;
  minNights?: number;
  maxGuests?: number | null;
  deposit: number;
  bedrooms: number;
  bathrooms: number;
  amenities: string[];
  address: string;
  landlordName: string;
  landlordPhone: string;
  isVerified: boolean;
  photoCount: number;
}

const AMENITIES = ["Borehole water", "Parking", "Plot", "Wi-Fi ready", "Prepaid meter", "Security"];

const MAX_POST_IMAGE_FILE_BYTES = 15 * 1024 * 1024;
const POST_IMAGE_MAX_SIDE = 1600;
/* Five photos share one JSON request, so each one gets the same modest budget. */
const POST_IMAGE_TARGET_BYTES = LISTING_PHOTO_TARGET_BYTES;
const POST_IMAGE_MAX_BYTES = 480_000;

function dataUrlBytes(dataUrl: string): number {
  const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

function loadBrowserImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("That file could not be read as a photo."));
    };
    img.src = objectUrl;
  });
}

function renderPostImage(image: HTMLImageElement, maxSide: number, quality: number): string {
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  if (!width || !height) throw new Error("That file could not be read as a photo.");

  const scale = Math.min(1, maxSide / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not prepare that photo.");

  /* Flatten transparency onto white so a PNG screenshot still looks right. */
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL("image/jpeg", quality);
  if (!dataUrl.startsWith("data:image/jpeg;base64,")) {
    throw new Error("Could not prepare that photo.");
  }
  return dataUrl;
}

/** Shrink a phone photo before it travels to the API and Supabase Storage. */
async function preparePostImage(file: File): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Choose a JPG, PNG or WebP photo.");
  }
  if (file.size > MAX_POST_IMAGE_FILE_BYTES) {
    throw new Error("That photo is too large. Choose one under 15MB.");
  }

  const image = await loadBrowserImage(file);
  let maxSide = POST_IMAGE_MAX_SIDE;
  let quality = 0.82;
  let dataUrl = renderPostImage(image, maxSide, quality);

  while (dataUrlBytes(dataUrl) > POST_IMAGE_TARGET_BYTES && (quality > 0.6 || maxSide > 1000)) {
    if (quality > 0.6) quality = Math.max(0.6, quality - 0.08);
    else maxSide = Math.max(1000, maxSide - 200);
    dataUrl = renderPostImage(image, maxSide, quality);
  }

  if (dataUrlBytes(dataUrl) > POST_IMAGE_MAX_BYTES) {
    throw new Error("That photo is still too large. Choose a smaller one.");
  }
  return dataUrl;
}

/* ---------------- marketplace ---------------- */

export function MarketplaceClient({
  initial,
  zoneName,
  zoneId,
  hasMore: initialHasMore,
  pageSize,
  title,
  sub,
}: {
  initial: Listing[];
  zoneName: string;
  zoneId?: number;
  hasMore?: boolean;
  pageSize?: number;
  title?: string;
  sub?: string;
}) {
  const [listings, setListings] = useState<Listing[]>(initial);
  const [showForm, setShowForm] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(Boolean(initialHasMore));
  const [loadingMore, setLoadingMore] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 2600);
  };

  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMore) return;
    setLoadingMore(true);
    const nextPage = page + 1;
    try {
      const qs = new URLSearchParams({
        page: String(nextPage),
        limit: String(pageSize ?? 12),
      });
      if (zoneId) qs.set("zoneId", String(zoneId));
      const res = await fetch(`/api/listings?${qs.toString()}`);
      const json = await res.json();
      if (!json.ok || !Array.isArray(json.data)) return;
      setListings((prev) => {
        const ids = new Set(prev.map((l) => l.id));
        const fresh = (json.data as Listing[]).filter((l) => !ids.has(l.id));
        return [...prev, ...fresh];
      });
      setPage(nextPage);
      setHasMore(Boolean(json.hasMore));
    } catch {
      /* keep hasMore so user can retry via button */
    } finally {
      setLoadingMore(false);
    }
  }, [hasMore, loadingMore, page, pageSize, zoneId]);

  useEffect(() => {
    if (!hasMore) return;
    const el = sentinelRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) loadMore();
      },
      { rootMargin: "400px" }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [hasMore, loadMore]);

  return (
    <div className="mx-auto max-w-6xl px-4">
      <PageHead
        className="mt-8"
        eyebrow={zoneName}
        title={title ?? "Marketplace"}
        sub={sub ?? "Neighbours selling near you. You deal directly. PataKaribu stays out of it."}
        action={
          <Button onClick={() => setShowForm(!showForm)} size="lg" variant={showForm ? "outline" : "primary"}>
            {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {showForm ? "Close" : "Post an item for free"}
          </Button>
        }
      />

      <Notice icon={<ShieldCheck className="h-4 w-4" />} className="mt-6">
        <strong>Deal safely:</strong> meet in a public place, inspect before paying, and never pay in advance.
        PataKaribu is not a party to these transactions. Service posts are reviewed before they go public.
      </Notice>

      {showForm && (
        <PostForm
          onPosted={(l, pendingApproval) => {
            if (!pendingApproval) setListings((prev) => [l, ...prev]);
            setShowForm(false);
            flash(
              pendingApproval
                ? "Your service was submitted for admin approval. It will go public after review."
                : "Your item is live on the board"
            );
          }}
        />
      )}

      <div className="mt-7 grid grid-cols-2 gap-2.5 pb-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {listings.map((l) => (
          <MarketplaceListingCard
            key={l.id}
            listing={l}
            onMessage={(message) => flash(message)}
          />
        ))}
      </div>

      <div ref={sentinelRef} aria-hidden />

      {loadingMore && (
        <div className="grid grid-cols-2 gap-2.5 pb-6 sm:grid-cols-3 lg:grid-cols-4" aria-label="Loading more items">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-(--radius-md) border border-edge bg-surface p-3">
              <Skeleton className="h-36 rounded-(--radius-sm)" />
              <Skeleton className="mt-3 h-4 w-3/4" />
              <Skeleton className="mt-2 h-4 w-1/2" />
              <Skeleton className="mt-3 h-8 w-full rounded-full" />
            </div>
          ))}
        </div>
      )}

      {hasMore && !loadingMore ? (
        <div className="pb-6 text-center">
          <Button variant="outline" onClick={loadMore}>
            Load more
          </Button>
        </div>
      ) : !hasMore && listings.length > 0 ? (
        <p className="pb-6 text-center text-xs text-quiet">You&apos;re all caught up. {listings.length} posts in {zoneName}.</p>
      ) : null}

      <p className="mb-6 text-xs text-quiet">
        Posts stay on the board for 30 days, then roll off. Mark items as sold directly with the seller. It&apos;s
        your deal.
      </p>

      {toast && <Toast>{toast}</Toast>}
    </div>
  );
}

export function PostForm({
  onPosted,
  defaultCategoryId,
}: {
  onPosted: (l: Listing, pendingApproval: boolean) => void;
  defaultCategoryId?: number;
}) {
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [categoryId, setCategoryId] = useState(defaultCategoryId ? String(defaultCategoryId) : "");
  const [options, setOptions] = useState<MarketplaceCategoryOption[]>([]);
  const [attributes, setAttributes] = useState<Record<string, string>>({});
  const [condition, setCondition] = useState("Used");
  const [rateNote, setRateNote] = useState("");
  const [negotiable, setNegotiable] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [desc, setDesc] = useState("");
  const [images, setImages] = useState<{ dataUrl: string; name: string }[]>([]);
  const [preparingImage, setPreparingImage] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/marketplace/categories", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled || !json?.ok || !Array.isArray(json.options)) return;
        const list = json.options as MarketplaceCategoryOption[];
        setOptions(list);
        setCategoryId((current) => {
          if (current && list.some((option) => option.id === Number(current))) return current;
          return String(list.find((option) => option.isLeaf)?.id ?? "");
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const selected = options.find((option) => option.id === Number(categoryId));
  const leafOptions = options.filter((option) => option.isLeaf);

  const chooseImages = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;

    setErr(null);
    const room = MAX_LISTING_PHOTOS - images.length;
    if (room <= 0) {
      setErr(`You can add up to ${MAX_LISTING_PHOTOS} photos.`);
      return;
    }

    const chosen = files.slice(0, room);
    const skipped = files.length - chosen.length;
    setPreparingImage(true);
    const prepared: { dataUrl: string; name: string }[] = [];
    let firstError: string | null = null;
    for (const file of chosen) {
      try {
        prepared.push({ dataUrl: await preparePostImage(file), name: file.name });
      } catch (error) {
        if (!firstError)
          firstError = error instanceof Error ? error.message : "Could not read that photo.";
      }
    }
    if (prepared.length > 0) {
      setImages((prev) => [...prev, ...prepared].slice(0, MAX_LISTING_PHOTOS));
    }
    setPreparingImage(false);

    if (firstError) setErr(firstError);
    else if (skipped > 0)
      setErr(
        `You can add up to ${MAX_LISTING_PHOTOS} photos. ${skipped} ${
          skipped === 1 ? "was" : "were"
        } not added.`
      );
  };

  const removeImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const makeCover = (index: number) => {
    setImages((prev) => {
      if (index <= 0 || index >= prev.length) return prev;
      const next = [...prev];
      const [picked] = next.splice(index, 1);
      return [picked, ...next];
    });
  };

  const clearImages = () => {
    setImages([]);
    if (imageInputRef.current) imageInputRef.current.value = "";
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || title.trim().length < 3) return setErr("Give your post a title (3+ characters).");
    const p = Number(price);
    if (!Number.isFinite(p) || p <= 0) return setErr("Enter a price in KSh.");
    if (phone.replace(/\D/g, "").length < 9) return setErr("Enter a valid phone so buyers can reach you.");
    if (!selected) return setErr("Choose a category for your post.");
    setBusy(true);
    const res = await fetch("/api/listings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: title.trim(),
        description: desc.trim(),
        price: p,
        category: selected.path[selected.path.length - 1],
        categoryId: selected.id,
        condition,
        rateNote,
        attributes,
        imageDataList: images.length > 0 ? images.map((item) => item.dataUrl) : undefined,
        sellerName: name.trim() || "Neighbour",
        sellerPhone: phone.trim(),
        isNegotiable: negotiable,
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!data.ok) return setErr(data.error ?? "Could not post. Try again.");
    onPosted({
      id: data.id,
      title: title.trim(),
      description: desc.trim() || null,
      price: p,
      category: selected.path[selected.path.length - 1],
      categoryId: selected.id,
      condition,
      attributes,
      boosted: false,
      likeCount: 0,
      image: typeof data.image === "string" ? data.image : null,
      kind: selected.kind,
      rateNote: selected.kind === "service" ? rateNote : null,
      sellerName: name.trim() || "Neighbour",
      sellerPhone: phone.trim(),
      isNegotiable: negotiable,
      createdAt: new Date().toISOString(),
    }, data.status === "pending_approval");
    setTitle("");
    setPrice("");
    setDesc("");
    clearImages();
  };

  return (
    <form onSubmit={submit} className="card anim-fade-up mt-6 p-6">
      <h2 className="font-display text-lg font-extrabold">Post to the board</h2>
      <p className="mt-1 text-sm text-quiet">Free, instant, and visible to everyone in your zone.</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label="What are you posting?">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Hendrickson bike, like new"
            className={inputCls}
          />
        </Field>
        <Field label="Price (KSh)">
          <input
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            inputMode="numeric"
            placeholder="12000"
            className={inputCls}
          />
        </Field>
        <Field label="Category" className="sm:col-span-2">
          <select
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setAttributes({});
              setRateNote("");
            }}
            className={inputCls}
            disabled={leafOptions.length === 0}
          >
            <option value="">
              {leafOptions.length === 0 ? "Loading categories…" : "Choose a category"}
            </option>
            {leafOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>
        {(selected?.attributes ?? []).map((attribute) => (
          <Field key={attribute} label={attribute}>
            <input
              value={attributes[attribute] ?? ""}
              onChange={(e) =>
                setAttributes((prev) => ({ ...prev, [attribute]: e.target.value }))
              }
              placeholder={attribute}
              className={inputCls}
            />
          </Field>
        ))}
        {selected?.kind === "service" ? (
          <Field label="Rate note" className="sm:col-span-2">
            <input
              value={rateNote}
              onChange={(e) => setRateNote(e.target.value)}
              placeholder="From KSh 500 per visit"
              className={inputCls}
            />
          </Field>
        ) : (
          <Field label="Condition">
            <select value={condition} onChange={(e) => setCondition(e.target.value)} className={inputCls}>
              <option>New</option>
              <option>Used</option>
              <option>Like new</option>
            </select>
          </Field>
        )}
        <Field label="Your name">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Kiprop" className={inputCls} />
        </Field>
        <Field label="Phone (shown to buyers)">
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            inputMode="tel"
            placeholder="0722 123 456"
            className={inputCls}
          />
        </Field>
        <Field label="Description (optional)" className="sm:col-span-2">
          <input
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="A line or two about condition or pickup point"
            className={inputCls}
          />
        </Field>
      </div>

      <Field label={`Photos (optional, up to ${MAX_LISTING_PHOTOS})`} className="mt-4">
        <p className="mt-1 text-[11px] leading-relaxed text-quiet">
          Add up to {MAX_LISTING_PHOTOS} photos from your phone or computer. The first one is the
          cover buyers see on the board; the rest open in the gallery on the item page. We resize
          them automatically, so normal camera photos are fine.
        </p>
        <input
          ref={imageInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="hidden"
          onChange={chooseImages}
        />

        {images.length > 0 && (
          <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5">
            {images.map((item, index) => (
              <div
                key={`${item.name}-${index}`}
                className="group relative overflow-hidden rounded-(--radius-sm) bg-ink2 ring-1 ring-edge"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.dataUrl}
                  alt={`Photo ${index + 1}`}
                  className="aspect-square w-full object-cover"
                />
                {index === 0 && (
                  <span className="absolute left-1.5 top-1.5 rounded-full bg-ink/75 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-white">
                    Cover
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => removeImage(index)}
                  disabled={preparingImage || busy}
                  aria-label={`Remove photo ${index + 1}`}
                  className="tap absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-ink/70 text-white transition hover:bg-danger disabled:opacity-60"
                >
                  <X className="h-3 w-3" />
                </button>
                {index > 0 && (
                  <button
                    type="button"
                    onClick={() => makeCover(index)}
                    disabled={preparingImage || busy}
                    className="tap absolute inset-x-0 bottom-0 bg-ink/70 py-1 text-[9px] font-bold text-white transition hover:bg-ink/85 disabled:opacity-60"
                  >
                    Make cover
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="mt-2 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            disabled={preparingImage || busy || images.length >= MAX_LISTING_PHOTOS}
            className="tap flex flex-1 items-center justify-center gap-2 rounded-(--radius-md) border border-dashed border-edge bg-surface px-4 py-3 text-sm font-bold text-body transition hover:border-(--km-primary)/50 hover:bg-mist/60 disabled:opacity-60"
          >
            {preparingImage ? <Loader2 className="anim-spin h-4 w-4" /> : <Camera className="h-4 w-4" />}
            {preparingImage
              ? "Preparing photos…"
              : images.length === 0
                ? "Choose photos"
                : images.length >= MAX_LISTING_PHOTOS
                  ? "Photo limit reached"
                  : "Add more photos"}
          </button>
          <span className="text-[11px] font-bold text-quiet">
            {images.length}/{MAX_LISTING_PHOTOS} selected
          </span>
        </div>
      </Field>

      <label className="mt-4 flex w-fit cursor-pointer items-center gap-2.5 text-sm font-semibold">
        <input
          type="checkbox"
          checked={negotiable}
          onChange={(e) => setNegotiable(e.target.checked)}
          className="h-4 w-4"
          style={{ accentColor: "var(--km-primary)" }}
        />
        Price is negotiable
      </label>

      {err && <p className="mt-3 text-sm font-semibold text-danger">{err}</p>}

      <Button type="submit" size="lg" disabled={busy || preparingImage || options.length === 0} className="mt-5">
        {busy ? <Loader2 className="anim-spin h-4 w-4" /> : <Plus className="h-4 w-4" />} Post now for free
      </Button>
    </form>
  );
}

/* ---------------- housing ---------------- */

export function HouseCard({ h, link = true, compact = false }: { h: House; link?: boolean; compact?: boolean }) {
  const stay = h.listingType === "stay";
  const price = stay ? h.nightlyRate ?? 0 : h.rent;
  const inner = (
    <Card as="article" hover className="anim-fade-up group flex h-full flex-col overflow-hidden">
      <div className="relative">
        <Img src={h.image} alt={h.title} className={compact ? "h-28 md:h-32" : "h-44"} zoom />
        {h.isVerified && (
          <span
            className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-surface/95 px-2 py-0.5 text-[10px] font-extrabold shadow-sm backdrop-blur-sm"
            style={{ color: "var(--km-primary)" }}
          >
            <BadgeCheck className="h-3 w-3" /> {compact ? "Verified" : "Verified by PataKaribu"}
          </span>
        )}
        {stay && (
          <span
            className="absolute right-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-extrabold text-white shadow-sm"
            style={{ background: "var(--km-accent)" }}
          >
            Short stay
          </span>
        )}
        {h.photoCount > 0 && (
          <div className="absolute bottom-2 left-2">
            <OverlayBadge tone="ink">
              <Camera className="h-3 w-3" /> {h.photoCount} photos
            </OverlayBadge>
          </div>
        )}
      </div>
      <div className={compact ? "flex flex-1 flex-col p-3" : "flex flex-1 flex-col p-4"}>
        <p className={compact ? "truncate text-[13px] font-extrabold" : "truncate text-sm font-extrabold"}>{h.title}</p>
        <p className={compact ? "mt-1 flex items-center gap-1 truncate text-[11px] text-quiet" : "mt-1 flex items-center gap-1 text-xs text-quiet"}>
          <MapPin className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{h.address}</span>
        </p>
        {compact ? (
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-bold text-quiet">
            <span>{h.bedrooms} bed</span>
            <span>·</span>
            <span>{h.bathrooms} bath</span>
          </p>
        ) : (
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <Badge tone="neutral">
              <BedDouble className="h-3 w-3" /> {h.bedrooms} bed
            </Badge>
            <Badge tone="neutral">
              <Bath className="h-3 w-3" /> {h.bathrooms} bath
            </Badge>
            {stay ? (
              <Badge tone="neutral">
                {h.minNights && h.minNights > 1 ? `${h.minNights} night min` : "Nightly"}
              </Badge>
            ) : (
              <Badge tone="neutral">Deposit {ksh(h.deposit)}</Badge>
            )}
          </div>
        )}
        <div className={compact ? "mt-auto flex flex-wrap items-center justify-between gap-2 pt-2.5" : "mt-auto flex items-center justify-between pt-4"}>
          <span className={compact ? "price font-display text-base font-extrabold" : "price font-display text-lg font-extrabold"}>
            {ksh(price)}
            <span className="text-xs font-bold text-quiet">{stay ? "/night" : "/mo"}</span>
          </span>
          <span className="flex items-center gap-1 text-[11px] font-extrabold sm:text-xs" style={{ color: "var(--km-accent)" }}>
            <span className="hidden sm:inline">{stay ? "Book stay" : "Request viewing"}</span>
            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </Card>
  );
  return (
    <div className="relative h-full">
      {/* floating heart sits above the card link so the anchor stays valid */}
      <div className="absolute right-2 top-2 z-10">
        <SaveButton
          overlay
          size="sm"
          draft={{
            kind: "house",
            id: h.id,
            title: h.title,
            image: h.image ?? undefined,
            price: h.listingType === "stay" ? h.nightlyRate ?? 0 : h.rent,
            subtitle: `${h.bedrooms} bed · ${h.address}`,
            landlordName: h.landlordName,
            landlordPhone: h.landlordPhone,
          }}
        />
      </div>
      {link ? (
        <Link href={`/housing/${h.id}`} className="tap group block h-full">
          {inner}
        </Link>
      ) : (
        inner
      )}
    </div>
  );
}

export function HousingClient({
  initial,
  zones = [],
  isLandlord = false,
}: {
  initial: House[];
  zones?: { id: number; name: string }[];
  isLandlord?: boolean;
}) {
  const [houses, setHouses] = useState(initial);
  const [showForm, setShowForm] = useState(false);
  const [kind, setKind] = useState<"all" | "rent" | "stay">("all");
  const [toast, setToast] = useState<string | null>(null);
  const [posted, setPosted] = useState<{ id: number; title: string; manageUrl: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 3200);
  };

  const copyManageLink = async () => {
    if (!posted) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${posted.manageUrl}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      flash("Clipboard unavailable. Select and copy the link above.");
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4">
      <PageHero
        className="mt-6"
        eyebrow="Verified rentals"
        icon={<ShieldCheck className="h-3 w-3" />}
        title="Houses in your zone"
        sub="Verified monthly rentals and Airbnb-style short stays. Every listing is physically checked by PataKaribu before it goes live."
        meta={[
          { icon: <BadgeCheck className="h-3.5 w-3.5" />, label: "Physically verified" },
          { icon: <MapPin className="h-3.5 w-3.5" />, label: "Your zone" },
        ]}
        action={
          isLandlord ? (
            <Button href="/landlord" size="lg" variant="accent">
              <Building2 className="h-4 w-4" /> Open landlord console
            </Button>
          ) : (
            <Button onClick={() => setShowForm(!showForm)} size="lg" variant={showForm ? "outline" : "accent"}>
              {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {showForm ? "Close" : "List a property"}
            </Button>
          )
        }
      />

      {showForm && !isLandlord && (
        <HousingForm
          zones={zones}
          onSubmitted={(h, manageToken) => {
            setShowForm(false);
            setHouses((prev) => [...prev, { ...h, isVerified: false }]);
            setPosted({
              id: h.id,
              title: h.title,
              manageUrl: `/housing/${h.id}/manage?token=${manageToken}`,
            });
            setCopied(false);
            flash("Submitted! Our team verifies listings within 24 hours.");
          }}
        />
      )}

      {posted && (
        <div className="anim-fade-up card mt-6 p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-display text-base font-extrabold">
                Listing submitted: {posted.title}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-quiet">
                Our team verifies it within 24 hours. Save this private link: it is how you add,
                caption and reorder photos any time.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPosted(null)}
              aria-label="Dismiss"
              className="tap shrink-0 rounded-full p-1 text-quiet transition hover:bg-surface-2"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 basis-56 break-all rounded-(--radius-sm) bg-surface-2 px-2.5 py-2 text-[11px] font-semibold text-body">
              {posted.manageUrl}
            </code>
            <Button type="button" size="sm" variant="outline" onClick={copyManageLink}>
              {copied ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}
              {copied ? "Copied" : "Copy link"}
            </Button>
            <Link
              href={posted.manageUrl}
              className="tap inline-flex items-center gap-1 rounded-(--radius-sm) px-2.5 py-2 text-xs font-extrabold underline decoration-2 underline-offset-2"
              style={{ color: "var(--km-primary)" }}
            >
              Open photo manager
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}

      <div className="mt-7 flex flex-wrap items-center gap-2">
        {(
          [
            ["all", "All properties", houses.length],
            ["rent", "Monthly rentals", houses.filter((h) => h.listingType !== "stay").length],
            ["stay", "Short stays", houses.filter((h) => h.listingType === "stay").length],
          ] as const
        ).map(([value, label, count]) => (
          <button
            key={value}
            type="button"
            onClick={() => setKind(value)}
            aria-pressed={kind === value}
            className={cn(
              "tap rounded-full px-4 py-2 text-xs font-extrabold transition",
              kind === value ? "text-white" : "border border-edge text-body/70 hover:bg-mist"
            )}
            style={kind === value ? { background: "var(--km-primary)" } : undefined}
          >
            {label} ({count})
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-4 pb-6 sm:grid-cols-2 lg:grid-cols-3">
        {houses
          .filter((h) => kind === "all" || (kind === "stay" ? h.listingType === "stay" : h.listingType !== "stay"))
          .map((h) => (
          <div key={h.id} className={cn("relative", !h.isVerified && "opacity-70")}>
            {!h.isVerified && (
              <span className="absolute left-3 top-3 z-10">
                <Badge tone="warn">Verification in progress</Badge>
              </span>
            )}
            <HouseCard h={h} link={h.isVerified} />
          </div>
        ))}
      </div>

      <p className="mb-6 text-xs text-quiet">
        Landlords: verification includes a site visit, rent confirmation and ID check. No listing fee.
      </p>

      {toast && <Toast wide>{toast}</Toast>}
    </div>
  );
}

export function HousingForm({
  onSubmitted,
  zones = [],
}: {
  onSubmitted: (h: Omit<House, "isVerified">, manageToken: string) => void;
  zones?: { id: number; name: string }[];
}) {
  const [listingType, setListingType] = useState<"rent" | "stay">("rent");
  const [title, setTitle] = useState("");
  const [rent, setRent] = useState("");
  const [deposit, setDeposit] = useState("");
  const [nightlyRate, setNightlyRate] = useState("");
  const [minNights, setMinNights] = useState("1");
  const [maxGuests, setMaxGuests] = useState("");
  const [zoneId, setZoneId] = useState(String(zones[0]?.id ?? ""));
  const [beds, setBeds] = useState("1");
  const [baths, setBaths] = useState("1");
  const [address, setAddress] = useState("");
  const [desc, setDesc] = useState("");
  const [amenities, setAmenities] = useState<string[]>([]);
  const [images, setImages] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const toggleAmenity = (a: string) =>
    setAmenities((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));

  /* The first photo becomes the cover; the rest form the tour. */
  const addPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setPhotoBusy(true);
    setErr(null);
    try {
      const next = [...images];
      for (const file of Array.from(files)) {
        if (next.length >= MAX_HOUSE_PHOTOS_ON_POST) break;
        next.push(await preparePostImage(file));
      }
      setImages(next);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setPhotoBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const stay = listingType === "stay";
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setErr("Add a title, e.g. 2BR flat near the school.");
    if (stay ? !Number(nightlyRate) || Number(nightlyRate) <= 0 : !Number(rent) || Number(rent) <= 0)
      return setErr(stay ? "Enter the nightly rate." : "Enter the monthly rent.");
    if (!address.trim()) return setErr("Where is it? Block / street helps tenants find it.");
    if (phone.replace(/\D/g, "").length < 9) return setErr("Enter a valid landlord phone number.");
    setBusy(true);
    const res = await fetch("/api/housing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: title.trim(),
        description: desc.trim(),
        images,
        listingType,
        rent: stay ? 0 : Number(rent),
        deposit: stay ? 0 : Number(deposit) || Number(rent) * 2,
        nightlyRate: stay ? Number(nightlyRate) : null,
        minNights: Number(minNights) || 1,
        maxGuests: stay ? Number(maxGuests) || null : null,
        cleaningFee: 0,
        bedrooms: Number(beds),
        bathrooms: Number(baths),
        amenities,
        address: address.trim(),
        zoneId: Number(zoneId) || undefined,
        landlordName: name.trim() || "Landlord",
        landlordPhone: phone.trim(),
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!data.ok) return setErr(data.error ?? "Could not submit. Try again.");
    onSubmitted({
      id: data.id,
      title: title.trim(),
      description: desc.trim() || null,
      image: images[0],
      listingType,
      photoCount: images.length,
      rent: stay ? 0 : Number(rent),
      nightlyRate: stay ? Number(nightlyRate) : null,
      minNights: Number(minNights) || 1,
      maxGuests: stay ? Number(maxGuests) || null : null,
      deposit: stay ? 0 : Number(deposit) || Number(rent) * 2,
      bedrooms: Number(beds),
      bathrooms: Number(baths),
      amenities,
      address: address.trim(),
      landlordName: name.trim() || "Landlord",
      landlordPhone: phone.trim(),
    }, data.manageToken);
  };

  return (
    <form onSubmit={submit} className="card anim-fade-up mt-6 p-6">
      <h2 className="font-display text-lg font-extrabold">List a property</h2>
      <p className="mt-1 text-sm text-quiet">
        Our team verifies every listing with a site visit before it goes live.
      </p>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setListingType("rent")}
          className={cn(
            "tap rounded-(--radius-md) border p-3 text-left transition",
            !stay ? "border-transparent text-white" : "border-edge hover:border-(--km-primary)/40"
          )}
          style={!stay ? { background: "var(--km-primary)" } : undefined}
        >
          <span className="text-sm font-extrabold">Monthly rental</span>
          <span className={cn("mt-0.5 block text-[11px]", !stay ? "text-white/80" : "text-quiet")}>
            Long-term home, paid monthly
          </span>
        </button>
        <button
          type="button"
          onClick={() => setListingType("stay")}
          className={cn(
            "tap rounded-(--radius-md) border p-3 text-left transition",
            stay ? "border-transparent text-white" : "border-edge hover:border-(--km-primary)/40"
          )}
          style={stay ? { background: "var(--km-accent)" } : undefined}
        >
          <span className="text-sm font-extrabold">Short stay</span>
          <span className={cn("mt-0.5 block text-[11px]", stay ? "text-white/85" : "text-quiet")}>
            Nightly price, dates and guests
          </span>
        </button>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <Field label="Title" className="sm:col-span-2">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={stay ? "2BR cottage near Lake Naivasha" : "2BR flat near Rafiki School"}
            className={inputCls}
          />
        </Field>
        <Field label={stay ? "Nightly rate (KSh)" : "Monthly rent (KSh)"}>
          <input
            value={stay ? nightlyRate : rent}
            onChange={(e) => (stay ? setNightlyRate(e.target.value) : setRent(e.target.value))}
            inputMode="numeric"
            placeholder={stay ? "4500" : "15000"}
            className={inputCls}
          />
        </Field>
        {stay ? (
          <>
            <Field label="Minimum nights">
              <input
                value={minNights}
                onChange={(e) => setMinNights(e.target.value)}
                inputMode="numeric"
                className={inputCls}
              />
            </Field>
            <Field label="Max guests">
              <input
                value={maxGuests}
                onChange={(e) => setMaxGuests(e.target.value)}
                inputMode="numeric"
                placeholder="4"
                className={inputCls}
              />
            </Field>
          </>
        ) : (
          <Field label="Deposit (KSh)">
            <input
              value={deposit}
              onChange={(e) => setDeposit(e.target.value)}
              inputMode="numeric"
              placeholder="30000"
              className={inputCls}
            />
          </Field>
        )}
        <Field label="Bedrooms">
          <select value={beds} onChange={(e) => setBeds(e.target.value)} className={inputCls}>
            <option>1</option>
            <option>2</option>
            <option>3</option>
            <option>4</option>
          </select>
        </Field>
        <Field label="Bathrooms">
          <select value={baths} onChange={(e) => setBaths(e.target.value)} className={inputCls}>
            <option>1</option>
            <option>2</option>
            <option>3</option>
          </select>
        </Field>
        <Field label="Address / block" className="sm:col-span-2">
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Block A, school road"
            className={inputCls}
          />
        </Field>
        <Field label="Zone">
          <select value={zoneId} onChange={(e) => setZoneId(e.target.value)} className={inputCls}>
            {zones.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Description (optional)">
          <input
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder={stay ? "Views, workspace, breakfast…" : "Borehole water, prepaid meter…"}
            className={inputCls}
          />
        </Field>
        <Field label="Landlord name">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Mr. Kariuki"
            className={inputCls}
          />
        </Field>
        <Field label="Landlord phone">
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            inputMode="tel"
            placeholder="0741 000 000"
            className={inputCls}
          />
        </Field>
      </div>

      <Field label="Amenities" className="mt-4">
        <div className="mt-1.5 flex flex-wrap gap-2">
          {AMENITIES.map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => toggleAmenity(a)}
              aria-pressed={amenities.includes(a)}
              className={cn(
                "tap rounded-full border px-3.5 py-1.5 text-xs font-bold transition",
                amenities.includes(a)
                  ? "border-transparent text-white"
                  : "border-edge text-body/60 hover:border-(--km-primary)/40"
              )}
              style={amenities.includes(a) ? { background: "var(--km-primary)" } : undefined}
            >
              {a}
            </button>
          ))}
        </div>
      </Field>

      <Field label={`Photos (${images.length}/${MAX_HOUSE_PHOTOS_ON_POST})`} className="mt-4">
        <p className="mt-1 text-[11px] leading-relaxed text-quiet">
          Add the cover photo first, then the rest of the tour. Tap a photo to remove it. You can add more from
          your private manage link after posting.
        </p>
        <div className="mt-2 flex flex-wrap gap-2.5">
          {images.map((src, index) => (
            <div key={`${src.slice(0, 32)}-${index}`} className="relative h-20 w-28 overflow-hidden rounded-(--radius-sm) ring-1 ring-edge">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`Photo ${index + 1}`} className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => setImages((prev) => prev.filter((_, i) => i !== index))}
                className="tap absolute right-1 top-1 rounded-full bg-ink/85 p-1 text-white"
                aria-label={`Remove photo ${index + 1}`}
              >
                <X className="h-3 w-3" />
              </button>
              {index === 0 && (
                <span className="absolute bottom-1 left-1 rounded-full bg-ink/80 px-1.5 py-0.5 text-[9px] font-extrabold text-white">
                  Cover
                </span>
              )}
            </div>
          ))}
          {images.length < MAX_HOUSE_PHOTOS_ON_POST && (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={photoBusy}
              className="tap flex h-20 w-28 flex-col items-center justify-center gap-1 rounded-(--radius-sm) border border-dashed border-edge text-[10px] font-bold text-quiet transition hover:border-(--km-primary)/50"
            >
              {photoBusy ? <Loader2 className="anim-spin h-4 w-4" /> : <Camera className="h-4 w-4" />}
              Add photo
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => addPhotos(e.target.files)}
          />
        </div>
      </Field>

      {err && <p className="mt-3 text-sm font-semibold text-danger">{err}</p>}

      <Button type="submit" size="lg" disabled={busy} className="mt-5">
        {busy ? <Loader2 className="anim-spin h-4 w-4" /> : <Plus className="h-4 w-4" />} Submit for verification
      </Button>
    </form>
  );
}

/* ---------------- viewing request ---------------- */

export function ViewingForm({
  houseId,
  landlordName,
  listingType = "rent",
  nightlyRate,
  minNights = 1,
  maxGuests,
}: {
  houseId: number;
  landlordName: string;
  listingType?: "rent" | "stay";
  nightlyRate?: number | null;
  minNights?: number;
  maxGuests?: number | null;
}) {
  const stay = listingType === "stay";
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [date, setDate] = useState("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guests, setGuests] = useState("1");
  const [message, setMessage] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const nights =
    checkIn && checkOut && checkOut > checkIn
      ? Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / 86_400_000)
      : 0;

  if (sent) {
    return (
      <div className="anim-pop rounded-(--radius-lg) bg-emerald-50 p-7 text-center dark:bg-emerald-500/10">
        <CheckCircle2 className="mx-auto h-10 w-10" style={{ color: "var(--km-primary)" }} />
        <p className="font-display mt-2.5 text-lg font-extrabold">{stay ? "Booking request sent" : "Request sent"}</p>
        <p className="mt-1 text-sm text-emerald-700 dark:text-emerald-300">
          {landlordName} has been notified and will call you about your {stay ? "stay" : "viewing"}.
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (name.trim().length < 2) return setErr("Enter your name.");
        if (phone.replace(/\D/g, "").length < 9) return setErr("Enter a valid phone number.");
        if (stay) {
          if (!checkIn || !checkOut) return setErr("Choose your check-in and check-out dates.");
          if (checkOut <= checkIn) return setErr("Check-out must be after check-in.");
          if (nights < minNights) return setErr(`This stay has a ${minNights}-night minimum.`);
        }
        setBusy(true);
        const res = await fetch(`/api/housing/${houseId}/viewing`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            phone: phone.trim(),
            preferredDate: stay ? "" : date,
            checkIn: stay ? checkIn : null,
            checkOut: stay ? checkOut : null,
            guests: stay ? Number(guests) || 1 : null,
            message: message.trim(),
          }),
        });
        const data = await res.json();
        setBusy(false);
        if (!data.ok) return setErr(data.error ?? "Could not send. Try again.");
        setSent(true);
      }}
      className="space-y-3.5"
    >
      <Field label="Your name">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Brian W."
          className={inputCls}
        />
      </Field>
      <Field label="Phone">
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          inputMode="tel"
          placeholder="0790 123 456"
          className={inputCls}
        />
      </Field>

      {stay ? (
        <>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Check-in">
              <input
                type="date"
                value={checkIn}
                onChange={(e) => setCheckIn(e.target.value)}
                className={inputCls}
              />
            </Field>
            <Field label="Check-out">
              <input
                type="date"
                value={checkOut}
                min={checkIn || undefined}
                onChange={(e) => setCheckOut(e.target.value)}
                className={inputCls}
              />
            </Field>
          </div>
          <Field label={maxGuests ? `Guests (max ${maxGuests})` : "Guests"}>
            <input
              value={guests}
              onChange={(e) => setGuests(e.target.value.replace(/\D/g, ""))}
              inputMode="numeric"
              max={maxGuests ?? undefined}
              className={inputCls}
            />
          </Field>
          {nights > 0 && nightlyRate ? (
            <p className="rounded-(--radius-sm) bg-surface2 px-3 py-2 text-xs text-quiet">
              {nights} night{nights === 1 ? "" : "s"} · estimated{" "}
              <b className="price text-body">{ksh(nightlyRate * nights)}</b>
              {minNights > 1 ? ` · ${minNights}-night minimum` : ""}
            </p>
          ) : (
            <p className="text-[11px] text-quiet">
              {minNights > 1 ? `${minNights}-night minimum. ` : ""}Send your dates and the host confirms availability and the total.
            </p>
          )}
        </>
      ) : (
        <Field label="Preferred day (optional)">
          <input
            value={date}
            onChange={(e) => setDate(e.target.value)}
            placeholder="Saturday, 10am"
            className={inputCls}
          />
        </Field>
      )}

      <Field label="Message (optional)">
        <input
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={stay ? "Late arrival, parking, breakfast…" : "Two of us would share…"}
          className={inputCls}
        />
      </Field>
      {err && <p className="text-sm font-semibold text-danger">{err}</p>}
      <Button type="submit" size="lg" full disabled={busy}>
        {busy ? <Loader2 className="anim-spin h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
        {stay ? "Request this stay" : "Request a viewing"}
      </Button>
    </form>
  );
}
