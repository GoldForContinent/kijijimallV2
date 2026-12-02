import { Phone, BadgeCheck, ArrowRight, Wrench, Camera } from "lucide-react";
import Link from "next/link";
import { Img } from "@/components/Img";
import { OverlayBadge } from "@/components/ui";

export interface ServiceCard {
  id: number;
  title: string;
  description: string | null;
  image: string | null;
  rateNote: string | null;
  category: string;
  sellerName: string;
  sellerPhone: string;
  photoCount: number;
  createdAt: Date;
}

/**
 * Services near you — fundis, salons, laundry, tutors, movers.
 *
 * Services are deliberately *not* storefronts: there's no cart and no
 * delivery. But a customer still wants to judge the work before calling, so
 * the whole card opens the provider's page and its portfolio. The card keeps
 * a direct Call button for people who just want to talk.
 */
export function ServiceGrid({ services }: { services: ServiceCard[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
      {services.map((s) => (
        <div key={s.id} className="card card-hover group relative flex flex-col overflow-hidden">
          <div className="relative">
            <Img src={s.image} alt={s.title} className="h-28 md:h-32" zoom />
            <div className="absolute left-2 top-2 max-w-[80%]">
              <OverlayBadge tone="ink">
                <Wrench className="h-3 w-3" /> <span className="truncate">{s.category}</span>
              </OverlayBadge>
            </div>
            {s.photoCount > 0 && (
              <div className="absolute bottom-2 left-2">
                <OverlayBadge tone="ink">
                  <Camera className="h-3 w-3" /> {s.photoCount} photos
                </OverlayBadge>
              </div>
            )}
          </div>
          <div className="flex flex-1 flex-col p-3">
            <Link
              href={`/services/${s.id}`}
              className="line-clamp-2 text-[13px] font-extrabold leading-snug after:absolute after:inset-0 after:z-0"
            >
              {s.title}
            </Link>
            {s.description && (
              <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-quiet">{s.description}</p>
            )}

            <div className="mt-2 flex flex-wrap items-center justify-between gap-1">
              <p className="text-xs font-extrabold" style={{ color: "var(--km-accent)" }}>
                {s.rateNote ?? "Ask for a quote"}
              </p>
              <span className="hidden shrink-0 items-center gap-1 text-[10px] font-bold text-quiet transition group-hover:text-body sm:inline-flex">
                View work
                <ArrowRight className="h-3 w-3 transition-transform duration-300 group-hover:translate-x-0.5" />
              </span>
            </div>

            <div className="relative z-10 mt-auto flex items-center justify-between gap-2 pt-3">
              <span className="flex min-w-0 items-center gap-1 text-[10px] font-bold text-quiet">
                <BadgeCheck className="h-3 w-3 shrink-0" style={{ color: "var(--km-primary)" }} />
                <span className="truncate">{s.sellerName}</span>
              </span>
              <a
                href={`tel:${s.sellerPhone}`}
                className="tap inline-flex shrink-0 items-center gap-1 rounded-full bg-ink px-2.5 py-1.5 text-[10px] font-extrabold text-white transition hover:bg-ink2 sm:px-3.5 sm:py-2 sm:text-[11px]"
              >
                <Phone className="h-3 w-3" /> Call
              </a>
            </div>
          </div>
        </div>
      ))}

      <Link
        href="/services"
        className="card card-hover tap flex h-full min-h-32 flex-col items-center justify-center gap-2 border border-dashed border-line2 bg-transparent p-4 text-center"
      >
        <span className="tint flex h-10 w-10 items-center justify-center rounded-full">
          <ArrowRight className="h-5 w-5" />
        </span>
        <span className="text-[13px] font-extrabold">Offer a service</span>
        <span className="text-[10px] text-quiet">
          List your trade for free. Customers call you directly.
        </span>
      </Link>
    </div>
  );
}
