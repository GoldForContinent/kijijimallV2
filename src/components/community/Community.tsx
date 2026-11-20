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
} from "lucide-react";
import { Img } from "../Img";
import { SaveButton } from "../wishlist/SaveButton";
import { ksh, timeAgo, cn } from "@/lib/utils";
import { HOUSE_PHOTO_LIBRARY, MAX_HOUSE_PHOTOS_ON_POST } from "@/lib/housingPhotos";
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
  rent: number;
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

/* Local photos already bundled in public/img — no network needed. */
export const ITEM_PRESETS: { label: string; url: string }[] = [
  { label: "Bike", url: "/img/p29884336-800x600.jpeg" },
  { label: "Phone", url: "/img/p4828816-800x600.jpeg" },
  { label: "Sofa", url: "/img/p18882063-800x600.jpeg" },
  { label: "Music", url: "/img/p13742518-800x600.jpeg" },
  { label: "Electronics", url: "/img/p27555698-800x600.jpeg" },
  { label: "Bike 2", url: "/img/p4828814-800x600.jpeg" },
];

const CATEGORIES = ["Bikes", "Phones", "Furniture", "Electronics", "Fashion", "Music", "Books", "Other"];
const AMENITIES = ["Borehole water", "Parking", "Plot", "Wi-Fi ready", "Prepaid meter", "Security"];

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
        PataKaribu is not a party to these transactions.
      </Notice>

      {showForm && (
        <PostForm
          onPosted={(l) => {
            setListings((prev) => [l, ...prev]);
            setShowForm(false);
            flash("Your item is live on the board");
          }}
        />
      )}

      <div className="mt-7 grid grid-cols-1 gap-4 pb-6 sm:grid-cols-2 lg:grid-cols-3">
        {listings.map((l) => {
          const isService = l.kind === "service";
          const itemHref = isService ? `/services/${l.id}` : `/marketplace/${l.id}`;
          return (
          <Card key={l.id} as="article" hover className="anim-fade-up group flex flex-col overflow-hidden">
            <div className="relative">
              <Link href={itemHref} className="block tap" aria-label={`View ${l.title}`}>
                <Img src={l.image} alt={l.title} className="h-44" zoom />
              </Link>
              <div className="absolute left-2 top-2">
                <OverlayBadge tone="ink">
                  {isService ? l.category : `${l.category} · ${l.condition}`}
                </OverlayBadge>
              </div>
              {isService && (
                <div className="absolute left-2 top-10">
                  <OverlayBadge tone="brand">Service</OverlayBadge>
                </div>
              )}
              {l.isNegotiable && (
                <div className={cn("absolute left-2", isService ? "top-[3.75rem]" : "top-10")}>
                  <OverlayBadge tone="accent">Negotiable</OverlayBadge>
                </div>
              )}
              <div className="absolute right-2 top-2 z-10">
                <SaveButton
                  overlay
                  size="sm"
                  draft={{
                    kind: "listing",
                    id: l.id,
                    title: l.title,
                    image: l.image ?? undefined,
                    price: l.price,
                    subtitle: `${l.category} · Marketplace`,
                    sellerName: l.sellerName,
                    sellerPhone: l.sellerPhone,
                  }}
                />
              </div>
            </div>
            <div className="flex flex-1 flex-col p-4">
              <Link href={itemHref} className="tap">
                <p className="truncate text-sm font-extrabold">{l.title}</p>
              </Link>
              {l.description && <p className="mt-1 line-clamp-2 text-xs text-quiet">{l.description}</p>}
              <div className="mt-2.5 flex items-baseline justify-between gap-2">
                <span className="price font-display text-lg font-extrabold">
                  {isService ? l.rateNote ?? ksh(l.price) : ksh(l.price)}
                </span>
                {isService ? (
                  <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold text-quiet">
                    View work <ArrowRight className="h-3 w-3" />
                  </span>
                ) : (
                  <span className="truncate text-[11px] text-quiet">
                    {l.sellerName} · {timeAgo(l.createdAt)}
                  </span>
                )}
              </div>
              {isService && (
                <p className="mt-1 truncate text-[11px] text-quiet">
                  {l.sellerName} · {timeAgo(l.createdAt)}
                </p>
              )}
              <div className="relative z-10 mt-4 flex gap-2 pt-0.5">
                <a
                  href={`tel:${l.sellerPhone}`}
                  className="tap flex flex-1 items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-extrabold text-white transition hover:brightness-110"
                  style={{ background: "var(--km-primary)" }}
                >
                  <Phone className="h-3.5 w-3.5" /> Call
                </a>
                <a
                  href={`https://wa.me/${l.sellerPhone.replace(/^0/, "254")}?text=${encodeURIComponent(`Hi, is the ${l.title} still available?`)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="tap flex flex-1 items-center justify-center gap-1.5 rounded-full border border-edge py-2.5 text-xs font-extrabold transition hover:border-(--km-primary)/40"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                </a>
                <button
                  onClick={() => flash("Report received. We'll review it within 24 hours.")}
                  className="tap flex items-center justify-center rounded-full border border-edge px-3 text-quiet transition hover:border-danger/40 hover:text-danger"
                  aria-label="Report listing"
                >
                  <Flag className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </Card>
          );
        })}
      </div>

      <div ref={sentinelRef} aria-hidden />

      {loadingMore && (
        <div className="grid grid-cols-1 gap-4 pb-6 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading more items">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="rounded-(--radius-md) border border-edge bg-surface p-3">
              <Skeleton className="h-44 rounded-(--radius-sm)" />
              <Skeleton className="mt-3 h-4 w-3/4" />
              <Skeleton className="mt-2 h-4 w-1/2" />
              <Skeleton className="mt-3 h-10 w-full rounded-full" />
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

export function PostForm({ onPosted }: { onPosted: (l: Listing) => void }) {
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [condition, setCondition] = useState("Used");
  const [negotiable, setNegotiable] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [desc, setDesc] = useState("");
  const [image, setImage] = useState(ITEM_PRESETS[0].url);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || title.trim().length < 3) return setErr("Give your item a name (3+ characters).");
    const p = Number(price);
    if (!Number.isFinite(p) || p <= 0) return setErr("Enter a price in KSh.");
    if (phone.replace(/\D/g, "").length < 9) return setErr("Enter a valid phone so buyers can reach you.");
    setBusy(true);
    const res = await fetch("/api/listings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: title.trim(),
        description: desc.trim(),
        price: p,
        category,
        condition,
        image,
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
      category,
      condition,
      image,
      sellerName: name.trim() || "Neighbour",
      sellerPhone: phone.trim(),
      isNegotiable: negotiable,
      createdAt: new Date().toISOString(),
    });
    setTitle("");
    setPrice("");
    setDesc("");
  };

  return (
    <form onSubmit={submit} className="card anim-fade-up mt-6 p-6">
      <h2 className="font-display text-lg font-extrabold">Post to the board</h2>
      <p className="mt-1 text-sm text-quiet">Free, instant, and visible to everyone in your zone.</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label="What are you selling?">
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
        <Field label="Category">
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls}>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Condition">
          <select value={condition} onChange={(e) => setCondition(e.target.value)} className={inputCls}>
            <option>New</option>
            <option>Used</option>
            <option>Like new</option>
          </select>
        </Field>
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
            placeholder="A line or two about condition, pickup point…"
            className={inputCls}
          />
        </Field>
      </div>

      <Field label="Photo" className="mt-4">
        <div className="mt-1.5 flex flex-wrap gap-2.5">
          {ITEM_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setImage(p.url)}
              aria-label={p.label}
              className={cn(
                "tap overflow-hidden rounded-(--radius-sm) ring-1 ring-edge transition",
                image === p.url ? "ring-2" : "opacity-55 hover:opacity-100"
              )}
              style={image === p.url ? { boxShadow: "0 0 0 2px var(--km-primary)" } : undefined}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt={p.label} className="h-14 w-20 object-cover" />
            </button>
          ))}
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

      <Button type="submit" size="lg" disabled={busy} className="mt-5">
        {busy ? <Loader2 className="anim-spin h-4 w-4" /> : <Plus className="h-4 w-4" />} Post now for free
      </Button>
    </form>
  );
}

/* ---------------- housing ---------------- */

export function HouseCard({ h, link = true }: { h: House; link?: boolean }) {
  const inner = (
    <Card as="article" hover className="anim-fade-up group flex h-full flex-col overflow-hidden">
      <div className="relative">
        <Img src={h.image} alt={h.title} className="h-44" zoom />
        {h.isVerified && (
          <span
            className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-surface/95 px-2 py-0.5 text-[10px] font-extrabold shadow-sm backdrop-blur-sm"
            style={{ color: "var(--km-primary)" }}
          >
            <BadgeCheck className="h-3 w-3" /> Verified by PataKaribu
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
      <div className="flex flex-1 flex-col p-4">
        <p className="truncate text-sm font-extrabold">{h.title}</p>
        <p className="mt-1 flex items-center gap-1 text-xs text-quiet">
          <MapPin className="h-3.5 w-3.5" /> {h.address}
        </p>
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <Badge tone="neutral">
            <BedDouble className="h-3 w-3" /> {h.bedrooms} bed
          </Badge>
          <Badge tone="neutral">
            <Bath className="h-3 w-3" /> {h.bathrooms} bath
          </Badge>
          <Badge tone="neutral">Deposit {ksh(h.deposit)}</Badge>
        </div>
        <div className="mt-auto flex items-center justify-between pt-4">
          <span className="price font-display text-lg font-extrabold">
            {ksh(h.rent)}
            <span className="text-xs font-bold text-quiet">/mo</span>
          </span>
          <span className="flex items-center gap-1 text-xs font-extrabold" style={{ color: "var(--km-accent)" }}>
            Request viewing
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
            price: h.rent,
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

export function HousingClient({ initial }: { initial: House[] }) {
  const [houses, setHouses] = useState(initial);
  const [showForm, setShowForm] = useState(false);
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
      <PageHead
        className="mt-8"
        eyebrow="Verified rentals"
        title="Houses in your zone"
        sub="Every listing is physically checked by PataKaribu before it goes live. No agent fees, no surprises."
        action={
          <Button onClick={() => setShowForm(!showForm)} size="lg" variant={showForm ? "outline" : "primary"}>
            {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {showForm ? "Close" : "List a property"}
          </Button>
        }
      />

      {showForm && (
        <HousingForm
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

      <div className="mt-7 grid gap-4 pb-6 sm:grid-cols-2 lg:grid-cols-3">
        {houses.map((h) => (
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
}: {
  onSubmitted: (h: Omit<House, "isVerified">, manageToken: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [rent, setRent] = useState("");
  const [deposit, setDeposit] = useState("");
  const [beds, setBeds] = useState("1");
  const [baths, setBaths] = useState("1");
  const [address, setAddress] = useState("");
  const [desc, setDesc] = useState("");
  const [amenities, setAmenities] = useState<string[]>([]);
  const [images, setImages] = useState<string[]>([HOUSE_PHOTO_LIBRARY[0].url]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const toggleAmenity = (a: string) =>
    setAmenities((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));

  /* Selection order is the tour order: the first photo becomes the cover. */
  const toggleImage = (url: string) =>
    setImages((prev) => {
      if (prev.includes(url)) return prev.length === 1 ? prev : prev.filter((u) => u !== url);
      if (prev.length >= MAX_HOUSE_PHOTOS_ON_POST) return prev;
      return [...prev, url];
    });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setErr("Add a title, e.g. 2BR flat near the school.");
    if (!Number(rent) || Number(rent) <= 0) return setErr("Enter the monthly rent.");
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
        rent: Number(rent),
        deposit: Number(deposit) || Number(rent) * 2,
        bedrooms: Number(beds),
        bathrooms: Number(baths),
        amenities,
        address: address.trim(),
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
      photoCount: images.length,
      rent: Number(rent),
      deposit: Number(deposit) || Number(rent) * 2,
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

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <Field label="Title" className="sm:col-span-2">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="2BR flat near Rafiki School"
            className={inputCls}
          />
        </Field>
        <Field label="Monthly rent (KSh)">
          <input
            value={rent}
            onChange={(e) => setRent(e.target.value)}
            inputMode="numeric"
            placeholder="15000"
            className={inputCls}
          />
        </Field>
        <Field label="Deposit (KSh)">
          <input
            value={deposit}
            onChange={(e) => setDeposit(e.target.value)}
            inputMode="numeric"
            placeholder="30000"
            className={inputCls}
          />
        </Field>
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
        <Field label="Description (optional)">
          <input
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Borehole water, prepaid meter…"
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
          Tap to add the rooms a tenant should see. Add the cover first, then the rest of the tour. Tap again to
          remove. You can add more photos from your private manage link after posting.
        </p>
        <div className="mt-2 flex flex-wrap gap-2.5">
          {HOUSE_PHOTO_LIBRARY.map((p) => {
            const order = images.indexOf(p.url);
            const selected = order >= 0;
            const atMax = images.length >= MAX_HOUSE_PHOTOS_ON_POST;
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => toggleImage(p.url)}
                disabled={!selected && atMax}
                aria-pressed={selected}
                aria-label={`${p.label}${selected ? ", selected" : ""}`}
                className={cn(
                  "tap relative overflow-hidden rounded-(--radius-sm) ring-1 ring-edge transition",
                  selected
                    ? "ring-2"
                    : atMax
                    ? "cursor-not-allowed opacity-30"
                    : "opacity-55 hover:opacity-100"
                )}
                style={selected ? { boxShadow: "0 0 0 2px var(--km-primary)" } : undefined}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt={p.label} className="h-16 w-28 object-cover" />
                {selected && (
                  <span className="absolute left-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-ink/85 text-[10px] font-extrabold text-white">
                    {order + 1}
                  </span>
                )}
                <span className="absolute inset-x-0 bottom-0 bg-ink/60 px-1.5 py-0.5 text-[9px] font-bold text-white">
                  {p.label}
                </span>
              </button>
            );
          })}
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

export function ViewingForm({ houseId, landlordName }: { houseId: number; landlordName: string }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [date, setDate] = useState("");
  const [message, setMessage] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  if (sent) {
    return (
      <div className="anim-pop rounded-(--radius-lg) bg-emerald-50 p-7 text-center dark:bg-emerald-500/10">
        <CheckCircle2 className="mx-auto h-10 w-10" style={{ color: "var(--km-primary)" }} />
        <p className="font-display mt-2.5 text-lg font-extrabold">Request sent</p>
        <p className="mt-1 text-sm text-emerald-700 dark:text-emerald-300">
          {landlordName} has been notified and will call you about your viewing.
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
        setBusy(true);
        const res = await fetch(`/api/housing/${houseId}/viewing`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            phone: phone.trim(),
            preferredDate: date,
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
      <Field label="Preferred day (optional)">
        <input
          value={date}
          onChange={(e) => setDate(e.target.value)}
          placeholder="Saturday, 10am"
          className={inputCls}
        />
      </Field>
      <Field label="Message (optional)">
        <input
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Two of us would share…"
          className={inputCls}
        />
      </Field>
      {err && <p className="text-sm font-semibold text-danger">{err}</p>}
      <Button type="submit" size="lg" full disabled={busy}>
        {busy ? <Loader2 className="anim-spin h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
        Request a viewing
      </Button>
    </form>
  );
}
