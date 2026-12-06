"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";
import { Img } from "@/components/Img";

export interface GalleryPhoto {
  id: number;
  image: string;
  caption: string | null;
}

/**
 * A photo tour — a provider's portfolio, a house's rooms or a marketplace
 * listing. The active photo is shown large with a row of thumbnails below;
 * picking a thumbnail swaps the main image, and tapping the main image opens a
 * keyboard-navigable lightbox.
 */
export function PhotoGallery({
  photos,
  owner,
}: {
  photos: GalleryPhoto[];
  /** Whose photos these are: a provider's name, or a house title. */
  owner: string;
}) {
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActive((i) => (open === null ? i : open));
        setOpen(null);
      }
      if (e.key === "ArrowRight") {
        setOpen((i) => (i === null ? i : (i + 1) % photos.length));
      }
      if (e.key === "ArrowLeft") {
        setOpen((i) => (i === null ? i : (i - 1 + photos.length) % photos.length));
      }
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, photos.length]);

  if (photos.length === 0) return null;

  const activeIndex = Math.min(active, photos.length - 1);
  const cover = photos[activeIndex];
  const current = open === null ? null : photos[open] ?? cover;

  const closeLightbox = () => {
    setActive(open === null ? activeIndex : open);
    setOpen(null);
  };

  return (
    <>
      <div className="grid gap-2.5">
        <button
          type="button"
          onClick={() => setOpen(activeIndex)}
          className="tap group relative overflow-hidden rounded-(--radius-lg) bg-ink2 text-left"
          aria-label={`Open photo ${activeIndex + 1} of ${photos.length} full size`}
        >
          <Img
            src={cover.image}
            alt={cover.caption ?? `${owner} photo ${activeIndex + 1}`}
            className="aspect-[16/10]"
            eager
          />
          <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/60 via-transparent to-transparent" />
          {cover.caption && (
            <span className="absolute inset-x-0 bottom-0 p-4 text-sm font-bold text-white md:p-5">
              {cover.caption}
            </span>
          )}
          <span className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-ink/55 text-white ring-1 ring-inset ring-white/20 backdrop-blur-sm">
            <Maximize2 className="h-4 w-4" />
          </span>
        </button>

        {photos.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {photos.map((photo, i) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => setActive(i)}
                aria-label={`Show photo ${i + 1} of ${photos.length}`}
                aria-pressed={i === activeIndex}
                className="tap relative h-16 w-20 overflow-hidden rounded-(--radius-md) bg-ink2 text-left ring-1 ring-edge transition hover:ring-(--km-primary)/50"
                style={
                  i === activeIndex
                    ? { boxShadow: "0 0 0 2px var(--km-primary)" }
                    : undefined
                }
              >
                <Img
                  src={photo.image}
                  alt={photo.caption ?? `${owner} photo ${i + 1}`}
                  className="h-full w-full"
                  zoom={i === activeIndex}
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {current && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${owner} photos`}
          className="fixed inset-0 z-[90] flex flex-col bg-ink/95 backdrop-blur-sm"
          onClick={closeLightbox}
        >
          <div className="flex items-center justify-between px-4 py-3 text-white">
            <p className="text-xs font-extrabold uppercase tracking-wider text-white/60">
              {owner} · {(open ?? 0) + 1} / {photos.length}
            </p>
            <button
              type="button"
              onClick={closeLightbox}
              className="tap flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-inset ring-white/20 transition hover:bg-white/20"
              aria-label="Close photos"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="relative flex min-h-0 flex-1 items-center justify-center px-3 pb-3 md:px-14">
            {photos.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen((i) => (i === null ? i : (i - 1 + photos.length) % photos.length));
                }}
                className="tap absolute left-2 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-inset ring-white/20 transition hover:bg-white/20 md:left-4"
                aria-label="Previous photo"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={current.image}
              alt={current.caption ?? `${owner} photo`}
              onClick={(e) => e.stopPropagation()}
              className="max-h-full max-w-full rounded-(--radius-md) object-contain shadow-2xl"
            />

            {photos.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen((i) => (i === null ? i : (i + 1) % photos.length));
                }}
                className="tap absolute right-2 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-inset ring-white/20 transition hover:bg-white/20 md:right-4"
                aria-label="Next photo"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>

          {current.caption && (
            <p className="px-5 pb-5 text-center text-sm font-semibold text-white/80">{current.caption}</p>
          )}
        </div>
      )}
    </>
  );
}
