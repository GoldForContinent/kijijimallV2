"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Bath,
  BedDouble,
  Building2,
  CalendarCheck,
  Camera,
  Check,
  ExternalLink,
  Home,
  KeyRound,
  Loader2,
  MapPin,
  Pause,
  Pencil,
  Phone,
  Play,
  Plus,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { Badge, Button, Card, Field, Notice, Toast, inputCls } from "@/components/ui";
import { cn, ksh } from "@/lib/utils";

/* ==========================================================================
   Landlord / host console.

   One console serves both kinds of property on purpose: a monthly rental and a
   short stay are the same job (list it, keep it current, answer people), but
   the numbers differ. The form and the cards switch on listingType so a host
   is never asked for "monthly rent" on an Airbnb-style stay.
   ========================================================================== */

export interface LandlordProperty {
  id: number;
  title: string;
  description: string | null;
  image: string | null;
  listingType: "rent" | "stay";
  rent: number;
  nightlyRate: number | null;
  minNights: number;
  cleaningFee: number;
  maxGuests: number | null;
  deposit: number;
  bedrooms: number;
  bathrooms: number;
  amenities: string[];
  address: string;
  zoneId: number;
  landlordName: string;
  landlordPhone: string;
  status: "pending" | "verified" | "rejected";
  isActive: boolean;
  manageToken: string | null;
  createdAt: string;
}

export interface LandlordViewing {
  id: number;
  housingId: number;
  kind: "viewing" | "booking";
  name: string;
  phone: string;
  preferredDate: string | null;
  checkIn: string | null;
  checkOut: string | null;
  guests: number | null;
  message: string | null;
  status: string;
  createdAt: string;
  propertyTitle: string;
  listingType: "rent" | "stay";
}

interface ZoneOption {
  id: number;
  name: string;
}

const AMENITIES = [
  "Borehole water",
  "Parking",
  "Plot",
  "Wi-Fi",
  "Prepaid meter",
  "Security",
  "Furnished",
  "Hot shower",
  "Kitchen",
  "Air conditioning",
  "Pool",
  "Breakfast",
];

const MAX_PHOTOS = 5;

export function LandlordClient({
  initialProperties,
  initialViewings,
  zones,
  userName,
  userPhone,
  initialTab = "properties",
}: {
  initialProperties: LandlordProperty[];
  initialViewings: LandlordViewing[];
  zones: ZoneOption[];
  userName: string;
  userPhone: string;
  initialTab?: "properties" | "viewings";
}) {
  const [properties, setProperties] = useState(initialProperties);
  const [viewings, setViewings] = useState(initialViewings);
  const [tab, setTab] = useState<"properties" | "viewings">(initialTab);
  const [editing, setEditing] = useState<LandlordProperty | null>(null);
  const [adding, setAdding] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const flash = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(null), 3200);
  };

  const newRequests = viewings.filter((v) => v.status === "new").length;
  const live = properties.filter((p) => p.isActive && p.status === "verified").length;
  const pending = properties.filter((p) => p.status === "pending").length;

  const refresh = async () => {
    const [pRes, vRes] = await Promise.all([
      fetch("/api/landlord/properties", { cache: "no-store" }),
      fetch("/api/landlord/viewings", { cache: "no-store" }),
    ]);
    const pJson = await pRes.json().catch(() => null);
    const vJson = await vRes.json().catch(() => null);
    if (pJson?.ok) setProperties(pJson.properties ?? []);
    if (vJson?.ok) setViewings(vJson.viewings ?? []);
  };

  const patchProperty = async (id: number, body: Record<string, unknown>, message: string) => {
    setBusyId(id);
    setErr(null);
    try {
      const res = await fetch(`/api/landlord/properties/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        setErr(json?.error ?? "Could not update the property.");
        return false;
      }
      await refresh();
      flash(message);
      return true;
    } catch {
      setErr("Network problem. Try again.");
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const setViewingStatus = async (id: number, status: string) => {
    setBusyId(id);
    setErr(null);
    try {
      const res = await fetch(`/api/landlord/viewings/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        setErr(json?.error ?? "Could not update the request.");
        return;
      }
      setViewings((prev) => prev.map((v) => (v.id === id ? { ...v, status } : v)));
      flash("Request updated");
    } catch {
      setErr("Network problem. Try again.");
    } finally {
      setBusyId(null);
    }
  };

  const removeProperty = async (id: number) => {
    setBusyId(id);
    setErr(null);
    try {
      const res = await fetch(`/api/landlord/properties/${id}`, { method: "DELETE" });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        setErr(json?.error ?? "Could not delete the property.");
        return;
      }
      setProperties((prev) => prev.filter((p) => p.id !== id));
      setConfirmDelete(null);
      flash("Property deleted");
    } catch {
      setErr("Network problem. Try again.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 pb-14">
      <div className="mt-7 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Landlord console</p>
          <h1 className="font-display mt-1 text-2xl font-extrabold tracking-tight">Your properties</h1>
          <p className="mt-1 text-sm text-quiet">
            Signed in as {userName}. Post monthly rentals or short stays, and answer viewing and booking requests here.
          </p>
        </div>
        <Button
          onClick={() => {
            setAdding(true);
            setEditing(null);
          }}
          size="lg"
        >
          <Plus className="h-4 w-4" /> Add property
        </Button>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Stat label="Properties" value={properties.length} icon={<Building2 className="h-4 w-4" />} />
        <Stat label="Live" value={live} icon={<Home className="h-4 w-4" />} tone="positive" />
        <Stat label="Pending review" value={pending} icon={<Pause className="h-4 w-4" />} tone="warn" />
        <Stat label="New requests" value={newRequests} icon={<CalendarCheck className="h-4 w-4" />} tone={newRequests ? "accent" : undefined} />
      </div>

      <div className="no-scrollbar mt-6 flex gap-2 overflow-x-auto border-b border-edge pb-2">
        <TabButton active={tab === "properties"} onClick={() => setTab("properties")}>
          Properties ({properties.length})
        </TabButton>
        <TabButton active={tab === "viewings"} onClick={() => setTab("viewings")}>
          Requests ({viewings.length})
          {newRequests > 0 && (
            <span className="ml-1 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold text-white" style={{ background: "var(--km-accent)" }}>
              {newRequests}
            </span>
          )}
        </TabButton>
      </div>

      {err && (
        <Notice className="mt-4">
          <span className="text-sm font-bold">{err}</span>
        </Notice>
      )}

      {tab === "properties" && (
        <div className="mt-5 space-y-3">
          {properties.length === 0 && (
            <Card className="p-8 text-center">
              <Building2 className="mx-auto h-8 w-8" style={{ color: "var(--km-primary)" }} />
              <p className="font-display mt-3 text-lg font-extrabold">No properties yet</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-quiet">
                Add a monthly rental or a short stay. Our team verifies it with a site visit before it appears in search.
              </p>
              <Button className="mt-4" onClick={() => setAdding(true)}>
                <Plus className="h-4 w-4" /> Add your first property
              </Button>
            </Card>
          )}

          {properties.map((p) => {
            const stay = p.listingType === "stay";
            const requestCount = viewings.filter((v) => v.housingId === p.id && v.status === "new").length;
            return (
              <Card key={p.id} className="overflow-hidden">
                <div className="flex flex-col gap-3.5 p-3.5 sm:flex-row sm:items-center">
                  <div className="relative h-28 w-full shrink-0 overflow-hidden rounded-(--radius-sm) bg-surface2 sm:h-24 sm:w-36">
                    {p.image ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={p.image} alt={p.title} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-faint">
                        <Home className="h-7 w-7" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={stay ? "warn" : "neutral"}>{stay ? "Short stay" : "Monthly rental"}</Badge>
                      <Badge tone={p.status === "verified" ? "positive" : p.status === "rejected" ? "danger" : "warn"}>
                        {p.status === "verified" ? "Verified" : p.status === "rejected" ? "Rejected" : "Pending review"}
                      </Badge>
                      {!p.isActive && <Badge tone="neutral">Paused</Badge>}
                      {requestCount > 0 && <Badge tone="warn">{requestCount} new</Badge>}
                    </div>
                    <p className="mt-1.5 truncate text-sm font-bold">{p.title}</p>
                    <p className="mt-0.5 flex items-center gap-1 text-[11px] text-quiet">
                      <MapPin className="h-3 w-3" /> {p.address}
                    </p>
                    <p className="price mt-1 text-sm font-extrabold">
                      {stay ? `${ksh(p.nightlyRate ?? 0)}/night` : `${ksh(p.rent)}/month`}
                      <span className="ml-2 text-[11px] font-bold text-quiet">
                        {p.bedrooms} bed · {p.bathrooms} bath{stay && p.maxGuests ? ` · ${p.maxGuests} guests` : ""}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 sm:flex-col sm:items-stretch">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditing(p);
                        setAdding(false);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        patchProperty(p.id, { isActive: !p.isActive }, p.isActive ? "Property paused" : "Property resumed")
                      }
                      disabled={busyId === p.id}
                    >
                      {busyId === p.id ? (
                        <Loader2 className="anim-spin h-3.5 w-3.5" />
                      ) : p.isActive ? (
                        <Pause className="h-3.5 w-3.5" />
                      ) : (
                        <Play className="h-3.5 w-3.5" />
                      )}
                      {p.isActive ? "Pause" : "Resume"}
                    </Button>
                    <div className="flex gap-1.5">
                      <Link
                        href={`/housing/${p.id}`}
                        className="tap inline-flex items-center justify-center gap-1 rounded-(--radius-sm) border border-edge px-2.5 py-1.5 text-[11px] font-extrabold text-quiet transition hover:text-body"
                      >
                        <ExternalLink className="h-3 w-3" /> View
                      </Link>
                      {p.manageToken && (
                        <Link
                          href={`/housing/${p.id}/manage?token=${p.manageToken}`}
                          className="tap inline-flex items-center justify-center gap-1 rounded-(--radius-sm) border border-edge px-2.5 py-1.5 text-[11px] font-extrabold text-quiet transition hover:text-body"
                        >
                          <Camera className="h-3 w-3" /> Photos
                        </Link>
                      )}
                      {confirmDelete === p.id ? (
                        <button
                          type="button"
                          onClick={() => removeProperty(p.id)}
                          disabled={busyId === p.id}
                          className="tap inline-flex items-center gap-1 rounded-(--radius-sm) bg-rose-600 px-2.5 py-1.5 text-[11px] font-extrabold text-white"
                        >
                          {busyId === p.id ? <Loader2 className="anim-spin h-3 w-3" /> : <Check className="h-3 w-3" />}
                          Confirm
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(p.id)}
                          className="tap inline-flex items-center justify-center gap-1 rounded-(--radius-sm) border border-edge px-2.5 py-1.5 text-[11px] font-extrabold text-quiet transition hover:text-rose-500"
                        >
                          <Trash2 className="h-3 w-3" /> Delete
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {tab === "viewings" && (
        <div className="mt-5 space-y-3">
          {viewings.length === 0 && (
            <Card className="p-8 text-center">
              <CalendarCheck className="mx-auto h-8 w-8" style={{ color: "var(--km-primary)" }} />
              <p className="font-display mt-3 text-lg font-extrabold">No requests yet</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-quiet">
                When a tenant asks to view a rental, or a guest asks to book a stay, it lands here.
              </p>
            </Card>
          )}

          {viewings.map((v) => {
            const stay = v.kind === "booking";
            return (
              <Card key={v.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={stay ? "warn" : "neutral"}>{stay ? "Stay request" : "Viewing request"}</Badge>
                      <Badge tone={v.status === "new" ? "warn" : v.status === "accepted" ? "positive" : "neutral"}>
                        {v.status}
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-sm font-bold">{v.propertyTitle}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-quiet">
                      <span className="font-bold text-body">{v.name}</span>
                      <a href={`tel:${v.phone}`} className="tap inline-flex items-center gap-1 font-bold" style={{ color: "var(--km-primary)" }}>
                        <Phone className="h-3 w-3" /> {v.phone}
                      </a>
                      {stay && v.checkIn && v.checkOut ? (
                        <span className="inline-flex items-center gap-1">
                          <CalendarCheck className="h-3 w-3" /> {v.checkIn} → {v.checkOut}
                          {v.guests ? ` · ${v.guests} guests` : ""}
                        </span>
                      ) : v.preferredDate ? (
                        <span className="inline-flex items-center gap-1">
                          <CalendarCheck className="h-3 w-3" /> {v.preferredDate}
                        </span>
                      ) : null}
                    </p>
                    {v.message && <p className="mt-1.5 rounded-(--radius-sm) bg-surface2 p-2 text-xs text-body/80">{v.message}</p>}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {v.status !== "accepted" && (
                      <Button size="sm" onClick={() => setViewingStatus(v.id, "accepted")} disabled={busyId === v.id}>
                        <Check className="h-3.5 w-3.5" /> Accept
                      </Button>
                    )}
                    {v.status !== "declined" && (
                      <Button size="sm" variant="outline" onClick={() => setViewingStatus(v.id, "declined")} disabled={busyId === v.id}>
                        <X className="h-3.5 w-3.5" /> Decline
                      </Button>
                    )}
                    {v.status !== "done" && (
                      <Button size="sm" variant="outline" onClick={() => setViewingStatus(v.id, "done")} disabled={busyId === v.id}>
                        Done
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {(adding || editing) && (
        <PropertyForm
          key={editing?.id ?? "new"}
          property={editing}
          zones={zones}
          defaultName={editing?.landlordName || userName}
          defaultPhone={editing?.landlordPhone || userPhone}
          onClose={() => {
            setAdding(false);
            setEditing(null);
          }}
          onSaved={async (message) => {
            setAdding(false);
            setEditing(null);
            await refresh();
            flash(message);
          }}
        />
      )}

      {toast && <Toast wide>{toast}</Toast>}
    </div>
  );
}

function Stat({
  label,
  value,
  icon,
  tone,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  tone?: "positive" | "warn" | "accent";
}) {
  const color =
    tone === "positive" ? "var(--km-primary)" : tone === "warn" ? "#b45309" : tone === "accent" ? "var(--km-accent)" : undefined;
  return (
    <Card className="p-3.5">
      <span className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-quiet">
        <span style={{ color }}>{icon}</span> {label}
      </span>
      <p className="price mt-1 text-2xl font-extrabold" style={{ color }}>
        {value}
      </p>
    </Card>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "tap flex shrink-0 items-center gap-1 rounded-full px-4 py-2 text-xs font-extrabold transition",
        active ? "text-white" : "border border-edge text-body/70 hover:bg-mist"
      )}
      style={active ? { background: "var(--km-primary)" } : undefined}
    >
      {children}
    </button>
  );
}

/* ---------------- add / edit form ---------------- */

function PropertyForm({
  property,
  zones,
  defaultName,
  defaultPhone,
  onClose,
  onSaved,
}: {
  property: LandlordProperty | null;
  zones: ZoneOption[];
  defaultName: string;
  defaultPhone: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [listingType, setListingType] = useState<"rent" | "stay">(property?.listingType ?? "rent");
  const [title, setTitle] = useState(property?.title ?? "");
  const [description, setDescription] = useState(property?.description ?? "");
  const [rent, setRent] = useState(String(property?.rent || ""));
  const [deposit, setDeposit] = useState(String(property?.deposit || ""));
  const [nightlyRate, setNightlyRate] = useState(String(property?.nightlyRate ?? ""));
  const [minNights, setMinNights] = useState(String(property?.minNights ?? 1));
  const [cleaningFee, setCleaningFee] = useState(String(property?.cleaningFee ?? 0));
  const [maxGuests, setMaxGuests] = useState(String(property?.maxGuests ?? ""));
  const [bedrooms, setBedrooms] = useState(String(property?.bedrooms ?? 1));
  const [bathrooms, setBathrooms] = useState(String(property?.bathrooms ?? 1));
  const [address, setAddress] = useState(property?.address ?? "");
  const [zoneId, setZoneId] = useState(String(property?.zoneId ?? zones[0]?.id ?? ""));
  const [amenities, setAmenities] = useState<string[]>(property?.amenities ?? []);
  const [landlordName, setLandlordName] = useState(property?.landlordName ?? defaultName);
  const [landlordPhone, setLandlordPhone] = useState(property?.landlordPhone ?? defaultPhone);
  const [photos, setPhotos] = useState<{ src: string; caption: string }[]>([]);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const stay = listingType === "stay";
  const canSubmit = useMemo(() => {
    if (title.trim().length < 3) return false;
    if (address.trim().length < 3) return false;
    if (landlordPhone.replace(/\D/g, "").length < 9) return false;
    if (stay) return Number(nightlyRate) > 0;
    return Number(rent) > 0;
  }, [title, address, landlordPhone, stay, nightlyRate, rent]);

  const toggleAmenity = (a: string) =>
    setAmenities((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : prev.length < 12 ? [...prev, a] : prev));

  const addFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setPhotoBusy(true);
    setErr(null);
    try {
      const next = [...photos];
      for (const file of Array.from(files)) {
        if (next.length >= MAX_PHOTOS) break;
        const dataUrl = await preparePhoto(file);
        next.push({ src: dataUrl, caption: "" });
      }
      setPhotos(next);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setPhotoBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return setErr("Fill in the title, address, price and phone first.");
    setBusy(true);
    setErr(null);

    const common = {
      title: title.trim(),
      description: description.trim(),
      listingType,
      rent: stay ? 0 : Number(rent),
      deposit: stay ? 0 : Number(deposit) || Number(rent) * 2,
      nightlyRate: stay ? Number(nightlyRate) : null,
      minNights: Number(minNights) || 1,
      cleaningFee: Number(cleaningFee) || 0,
      maxGuests: stay ? Number(maxGuests) || null : null,
      bedrooms: Number(bedrooms) || 1,
      bathrooms: Number(bathrooms) || 1,
      address: address.trim(),
      zoneId: Number(zoneId) || undefined,
      amenities,
      landlordName: landlordName.trim() || "Landlord",
      landlordPhone: landlordPhone.trim(),
    };

    try {
      if (property) {
        const res = await fetch(`/api/landlord/properties/${property.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(common),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.ok) {
          setErr(json?.error ?? "Could not save the property.");
          return;
        }
        onSaved("Property updated");
      } else {
        const res = await fetch("/api/housing", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...common, images: photos.map((p) => p.src) }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.ok) {
          setErr(json?.error ?? "Could not post the property.");
          return;
        }
        onSaved("Property submitted for verification");
      }
    } catch {
      setErr("Network problem. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/70 backdrop-blur-sm sm:items-center sm:p-5">
      <form
        onSubmit={submit}
        className="anim-fade-up max-h-[94vh] w-full max-w-2xl overflow-y-auto rounded-t-(--radius-xl) bg-surface p-5 shadow-2xl sm:rounded-(--radius-xl)"
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="font-display text-lg font-extrabold">{property ? "Edit property" : "Add a property"}</p>
            <p className="mt-0.5 text-xs text-quiet">
              {property ? "Changes go live immediately on a verified listing." : "Our team verifies it with a site visit before it goes live."}
            </p>
          </div>
          <button type="button" onClick={onClose} className="tap text-quiet transition hover:text-body" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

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
            <span className="flex items-center gap-1.5 text-sm font-extrabold">
              <KeyRound className="h-4 w-4" /> Monthly rental
            </span>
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
            <span className="flex items-center gap-1.5 text-sm font-extrabold">
              <Home className="h-4 w-4" /> Short stay
            </span>
            <span className={cn("mt-0.5 block text-[11px]", stay ? "text-white/85" : "text-quiet")}>
              Nightly price, dates and guests
            </span>
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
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
              onChange={(e) => (stay ? setNightlyRate(e.target.value.replace(/\D/g, "")) : setRent(e.target.value.replace(/\D/g, "")))}
              inputMode="numeric"
              placeholder={stay ? "4500" : "15000"}
              className={cn(inputCls, "price")}
            />
          </Field>

          {stay ? (
            <Field label="Minimum nights">
              <input
                value={minNights}
                onChange={(e) => setMinNights(e.target.value.replace(/\D/g, ""))}
                inputMode="numeric"
                className={inputCls}
              />
            </Field>
          ) : (
            <Field label="Deposit (KSh)">
              <input
                value={deposit}
                onChange={(e) => setDeposit(e.target.value.replace(/\D/g, ""))}
                inputMode="numeric"
                placeholder="30000"
                className={cn(inputCls, "price")}
              />
            </Field>
          )}

          {stay && (
            <>
              <Field label="Cleaning fee (KSh)">
                <input
                  value={cleaningFee}
                  onChange={(e) => setCleaningFee(e.target.value.replace(/\D/g, ""))}
                  inputMode="numeric"
                  className={cn(inputCls, "price")}
                />
              </Field>
              <Field label="Max guests">
                <input
                  value={maxGuests}
                  onChange={(e) => setMaxGuests(e.target.value.replace(/\D/g, ""))}
                  inputMode="numeric"
                  placeholder="4"
                  className={inputCls}
                />
              </Field>
            </>
          )}

          <Field label="Bedrooms">
            <select value={bedrooms} onChange={(e) => setBedrooms(e.target.value)} className={inputCls}>
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Bathrooms">
            <select value={bathrooms} onChange={(e) => setBathrooms(e.target.value)} className={inputCls}>
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Address / block">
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

          <Field label="Contact name">
            <input value={landlordName} onChange={(e) => setLandlordName(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Contact phone">
            <input
              value={landlordPhone}
              onChange={(e) => setLandlordPhone(e.target.value)}
              inputMode="tel"
              className={inputCls}
            />
          </Field>

          <Field label="Description" className="sm:col-span-2">
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder={stay ? "What makes the stay special — views, workspace, breakfast…" : "Borehole water, prepaid meter, parking…"}
              className={inputCls}
            />
          </Field>
        </div>

        <Field label="Amenities" className="mt-4">
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {AMENITIES.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => toggleAmenity(a)}
                aria-pressed={amenities.includes(a)}
                className={cn(
                  "tap rounded-full border px-3 py-1.5 text-[11px] font-bold transition",
                  amenities.includes(a) ? "border-transparent text-white" : "border-edge text-body/60 hover:border-(--km-primary)/40"
                )}
                style={amenities.includes(a) ? { background: "var(--km-primary)" } : undefined}
              >
                {a}
              </button>
            ))}
          </div>
        </Field>

        {!property && (
          <Field label={`Photos (${photos.length}/${MAX_PHOTOS})`} className="mt-4">
            <div className="mt-1.5 flex flex-wrap gap-2">
              {photos.map((photo, index) => (
                <div key={`${photo.src.slice(0, 40)}-${index}`} className="relative h-16 w-24 overflow-hidden rounded-(--radius-sm) ring-1 ring-edge">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.src} alt={`Photo ${index + 1}`} className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== index))}
                    className="absolute right-1 top-1 rounded-full bg-ink/80 p-1 text-white"
                    aria-label="Remove photo"
                  >
                    <X className="h-3 w-3" />
                  </button>
                  {index === 0 && (
                    <span className="absolute bottom-1 left-1 rounded-full bg-ink/80 px-1.5 text-[9px] font-extrabold text-white">Cover</span>
                  )}
                </div>
              ))}
              {photos.length < MAX_PHOTOS && (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={photoBusy}
                  className="tap flex h-16 w-24 flex-col items-center justify-center gap-1 rounded-(--radius-sm) border border-dashed border-edge text-[10px] font-bold text-quiet transition hover:border-(--km-primary)/50"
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
                onChange={(e) => addFiles(e.target.files)}
              />
            </div>
            <p className="mt-1 text-[11px] text-quiet">The first photo becomes the cover. JPG, PNG or WebP.</p>
          </Field>
        )}

        {property && (
          <p className="mt-4 rounded-(--radius-sm) bg-surface2 p-2.5 text-[11px] text-quiet">
            Manage this listing&apos;s full photo tour from its{" "}
            <Link
              href={`/housing/${property.id}/manage?token=${property.manageToken ?? ""}`}
              className="font-extrabold underline decoration-2 underline-offset-2"
              style={{ color: "var(--km-primary)" }}
            >
              photo manager
            </Link>
            .
          </p>
        )}

        {err && <p className="mt-3 text-sm font-semibold text-danger">{err}</p>}

        <div className="mt-5 flex gap-2">
          <Button type="submit" size="lg" disabled={busy || !canSubmit} full>
            {busy ? <Loader2 className="anim-spin h-4 w-4" /> : <Check className="h-4 w-4" />}
            {busy ? "Saving…" : property ? "Save changes" : "Submit for verification"}
          </Button>
          <Button type="button" size="lg" variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}

/* ---------------- browser photo prep ---------------- */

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

async function preparePhoto(file: File): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Choose a JPG, PNG or WebP photo.");
  }
  if (file.size > 15 * 1024 * 1024) throw new Error("That photo is too large. Choose one under 15MB.");

  const image = await loadBrowserImage(file);
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  if (!width || !height) throw new Error("That file could not be read as a photo.");

  let maxSide = 1500;
  let quality = 0.82;
  let dataUrl = "";
  for (let attempt = 0; attempt < 6; attempt++) {
    const scale = Math.min(1, maxSide / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not prepare that photo.");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    dataUrl = canvas.toDataURL("image/jpeg", quality);
    const bytes = Math.floor((dataUrl.length - "data:image/jpeg;base64,".length) * 0.75);
    if (bytes <= 1_200_000) break;
    if (quality > 0.6) quality = Math.max(0.6, quality - 0.08);
    else maxSide = Math.max(900, maxSide - 200);
  }
  return dataUrl;
}
