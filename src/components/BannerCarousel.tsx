"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, MapPin } from "lucide-react";
import { useRouter } from "next/navigation";
import { Img } from "./Img";

export interface Banner {
  id: number;
  title: string;
  subtitle: string;
  image: string;
  ctaText: string;
  ctaLink: string;
  zoneName: string;
}

export function BannerCarousel({ banners, zoneName }: { banners: Banner[]; zoneName: string }) {
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const router = useRouter();
  const n = banners.length;

  const go = useCallback(
    (i: number) => setIdx(((i % n) + n) % n),
    [n]
  );

  useEffect(() => {
    if (paused || n < 2) return;
    const t = setInterval(() => setIdx((i) => (i + 1) % n), 5000);
    return () => clearInterval(t);
  }, [paused, n]);

  if (n === 0) return null;

  const goLink = (link: string) => {
    if (link.startsWith("#")) {
      document.querySelector(link)?.scrollIntoView({ behavior: "smooth" });
    } else {
      router.push(link);
    }
  };

  return (
    <div
      className="relative overflow-hidden rounded-(--radius-xl) shadow-lg"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => {
        setPaused(true);
        touchX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        setPaused(false);
        if (touchX.current !== null) {
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (dx > 40) go(idx - 1);
          if (dx < -40) go(idx + 1);
        }
        touchX.current = null;
      }}
    >
      <div
        className="flex transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{ transform: `translateX(-${idx * 100}%)` }}
      >
        {banners.map((b) => (
          <div key={b.id} className="relative h-64 w-full shrink-0 select-none md:h-72">
            <Img src={b.image} alt={b.title} className="absolute inset-0 h-full w-full" eager={b.id === banners[0].id} />
            <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/60 to-ink/10" />
            <div className="relative flex h-full flex-col justify-end gap-2 p-5 md:justify-center md:p-10">
              <span className="inline-flex w-fit items-center gap-1 rounded-full bg-white/12 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-white/90 ring-1 ring-inset ring-white/15 backdrop-blur-sm">
                <MapPin className="h-3 w-3" /> {b.zoneName} weekly
              </span>
              <h2 className="font-display max-w-md text-2xl font-extrabold leading-[1.08] tracking-tight text-white md:text-4xl">
                {b.title}
              </h2>
              <p className="max-w-sm text-sm leading-relaxed text-white/75">{b.subtitle}</p>
              {b.ctaText && (
                <button
                  onClick={() => goLink(b.ctaLink)}
                  className="tap font-display mt-1.5 w-fit rounded-full px-5 py-2.5 text-sm font-extrabold text-white shadow-lg transition hover:brightness-110"
                  style={{ background: "var(--km-accent)" }}
                >
                  {b.ctaText}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {n > 1 && (
        <>
          <button
            aria-label="Previous banner"
            onClick={() => go(idx - 1)}
            className="tap absolute left-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur-sm hover:bg-white/35 md:flex"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <button
            aria-label="Next banner"
            onClick={() => go(idx + 1)}
            className="tap absolute right-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur-sm hover:bg-white/35 md:flex"
          >
            <ArrowRight className="h-5 w-5" />
          </button>
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
            {banners.map((b, i) => (
              <button
                key={b.id}
                aria-label={`Go to banner ${i + 1}`}
                onClick={() => go(i)}
                className="h-1.5 rounded-full transition-all duration-300"
                style={{
                  width: i === idx ? 22 : 8,
                  background: i === idx ? "var(--km-accent)" : "rgba(255,255,255,0.5)",
                }}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
