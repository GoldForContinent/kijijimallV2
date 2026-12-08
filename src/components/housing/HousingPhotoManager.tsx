"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, ChevronDown, ChevronUp, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { Button, Toast } from "../ui";
import { HOUSE_PHOTO_LIBRARY, MAX_HOUSE_PHOTOS } from "@/lib/housingPhotos";
import { cn } from "@/lib/utils";

export interface ManagedPhoto {
  image: string;
  caption: string | null;
}

export function HousingPhotoManager({
  houseId,
  token,
  title,
  initial,
}: {
  houseId: number;
  token: string;
  title: string;
  initial: ManagedPhoto[];
}) {
  const [photos, setPhotos] = useState<ManagedPhoto[]>(initial);
  const [savedState, setSavedState] = useState(() => JSON.stringify(initial));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const dirty = JSON.stringify(photos) !== savedState;

  const addPhoto = (image: string, caption: string) =>
    setPhotos((prev) => {
      if (prev.length >= MAX_HOUSE_PHOTOS || prev.some((p) => p.image === image)) return prev;
      return [...prev, { image, caption }];
    });

  const removePhoto = (index: number) =>
    setPhotos((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)));

  const movePhoto = (index: number, delta: number) =>
    setPhotos((prev) => {
      const next = [...prev];
      const target = index + delta;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const setCaption = (index: number, caption: string) =>
    setPhotos((prev) => prev.map((p, i) => (i === index ? { ...p, caption } : p)));

  /* Photos picked from this device are shrunk before they travel to the API,
     then uploaded to Storage when the tour is saved. */
  const addFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setPhotoBusy(true);
    setErr(null);
    try {
      const next = [...photos];
      for (const file of Array.from(files)) {
        if (next.length >= MAX_HOUSE_PHOTOS) break;
        next.push({ image: await preparePhoto(file), caption: "" });
      }
      setPhotos(next);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setPhotoBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const save = async () => {
    if (photos.length === 0) return setErr("Keep at least one photo.");
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch(`/api/housing/${houseId}/photos`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          photos: photos.map((p) => ({
            image: p.image,
            caption: (p.caption ?? "").trim() || null,
          })),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setErr(data?.error ?? "Could not save. Try again.");
        return;
      }
      const returned: unknown = data?.photos;
      const cleaned: ManagedPhoto[] =
        Array.isArray(returned) && returned.length > 0
          ? returned.map((item) => {
              const row = item as { image?: unknown; caption?: unknown };
              return {
                image: typeof row.image === "string" ? row.image : "",
                caption: typeof row.caption === "string" ? row.caption : null,
              };
            }).filter((p) => p.image)
          : photos.map((p) => ({
              image: p.image,
              caption: (p.caption ?? "").trim() || null,
            }));
      setPhotos(cleaned);
      setSavedState(JSON.stringify(cleaned));
      setToast("Photo tour saved. The public listing is updated.");
      setTimeout(() => setToast(null), 3200);
      router.refresh();
    } catch {
      setErr("Network error. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="card mt-5 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">Your photo tour</p>
            <p className="mt-0.5 text-sm font-bold">
              {photos.length} of {MAX_HOUSE_PHOTOS} photos · the first is the cover
            </p>
          </div>
          <Button href={`/housing/${houseId}`} size="sm" variant="outline">
            View public listing
          </Button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {photos.map((photo, index) => (
            <div
              key={photo.image}
              className="rounded-(--radius-md) border border-edge bg-surface2 p-2"
            >
              <div className="relative overflow-hidden rounded-(--radius-sm)">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.image}
                  alt={photo.caption ?? `${title} photo ${index + 1}`}
                  className="h-36 w-full object-cover"
                />
                {index === 0 && (
                  <span className="absolute left-2 top-2 rounded-full bg-ink/85 px-2 py-0.5 text-[10px] font-extrabold text-white">
                    Cover
                  </span>
                )}
                <div className="absolute right-2 top-2 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => movePhoto(index, -1)}
                    disabled={index === 0}
                    aria-label="Move photo earlier in the tour"
                    className={cn(
                      "tap rounded-full bg-ink/80 p-1.5 text-white transition hover:bg-ink",
                      index === 0 && "pointer-events-none opacity-35"
                    )}
                  >
                    <ChevronUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => movePhoto(index, 1)}
                    disabled={index === photos.length - 1}
                    aria-label="Move photo later in the tour"
                    className={cn(
                      "tap rounded-full bg-ink/80 p-1.5 text-white transition hover:bg-ink",
                      index === photos.length - 1 && "pointer-events-none opacity-35"
                    )}
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removePhoto(index)}
                    disabled={photos.length <= 1}
                    aria-label="Remove photo"
                    className={cn(
                      "tap rounded-full bg-rose-600/90 p-1.5 text-white transition hover:bg-rose-600",
                      photos.length <= 1 && "pointer-events-none opacity-35"
                    )}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <input
                value={photo.caption ?? ""}
                onChange={(e) => setCaption(index, e.target.value)}
                maxLength={80}
                placeholder="Caption, for example Main bedroom"
                aria-label={`Caption for photo ${index + 1}`}
                className="mt-2 w-full rounded-(--radius-sm) border border-edge bg-surface px-2.5 py-1.5 text-xs text-body outline-none transition placeholder:text-faint focus:border-(--km-primary)"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="card mt-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="font-display text-base font-extrabold">Add more photos</p>
          <p className="text-[11px] text-quiet">Tap a room to add it to the end of the tour.</p>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {HOUSE_PHOTO_LIBRARY.map((preset) => {
            const added = photos.some((p) => p.image === preset.url);
            const full = photos.length >= MAX_HOUSE_PHOTOS;
            return (
              <button
                key={preset.url}
                type="button"
                onClick={() => addPhoto(preset.url, preset.label)}
                disabled={added || full}
                aria-pressed={added}
                className={cn(
                  "tap group relative overflow-hidden rounded-(--radius-sm) border border-edge text-left transition",
                  (added || full) && "cursor-not-allowed opacity-45"
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={preset.url} alt={preset.label} className="h-20 w-full object-cover" />
                <span className="flex items-center justify-between gap-1 bg-surface px-2 py-1.5 text-[10px] font-extrabold text-body">
                  {preset.label}
                  {!added && !full && <Plus className="h-3 w-3 shrink-0" />}
                </span>
                {added && (
                  <span className="absolute inset-0 flex items-center justify-center bg-ink/55 text-[11px] font-extrabold text-white">
                    Added
                  </span>
                )}
              </button>
            );
          })}
          {photos.length < MAX_HOUSE_PHOTOS && (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={photoBusy}
              className="tap flex h-full min-h-24 flex-col items-center justify-center gap-1 rounded-(--radius-sm) border border-dashed border-edge bg-surface px-2 text-[10px] font-extrabold text-quiet transition hover:border-(--km-primary)/50"
            >
              {photoBusy ? <Loader2 className="anim-spin h-4 w-4" /> : <Camera className="h-4 w-4" />}
              Upload from this device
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
        {photos.length >= MAX_HOUSE_PHOTOS && (
          <p className="mt-2 text-[11px] font-semibold text-quiet">
            That is the maximum of {MAX_HOUSE_PHOTOS}. Remove a photo first to swap one out.
          </p>
        )}
      </div>

      {err && <p className="mt-3 text-sm font-semibold text-danger">{err}</p>}

      <div className="sticky bottom-4 z-10 mt-4 flex flex-wrap items-center gap-3 rounded-(--radius-md) border border-edge bg-surface/95 p-3 shadow-lg backdrop-blur">
        <Button onClick={save} size="lg" disabled={busy || !dirty}>
          {busy ? <Loader2 className="anim-spin h-4 w-4" /> : <Save className="h-4 w-4" />}
          {busy ? "Saving…" : "Save photo tour"}
        </Button>
        <span className="text-[11px] font-semibold text-quiet">
          {dirty ? "Unsaved changes. Save to publish." : "Everything is saved."}
        </span>
      </div>

      {toast && <Toast wide>{toast}</Toast>}
    </div>
  );
}

/* ---------------- device photo prep ---------------- */

function loadImage(file: File): Promise<HTMLImageElement> {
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

  const image = await loadImage(file);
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
