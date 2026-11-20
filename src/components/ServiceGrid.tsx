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
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {services.map((s) => (
        <div key={s.id} className="card card-hover group relative flex flex-col overflow-hidden">
          <div className="relative">
            <Img src={s.image} alt={s.title} className="h-40" zoom />
            <div className="absolute left-2 top-2">
              <OverlayBadge tone="ink">
                <Wrench className="h-3 w-3" /> {s.category}
              </OverlayBadge>
            </div>
            {s.photoCount > 0 && (
              <div className="absolute bottom-2 left-2">
                <OverlayBadge tone="ink">
                  <Camera className="h-3 w-3" /> {s.photoCount} photos of work
                </OverlayBadge>
              </div>
            )}
          </div>
          <div className="flex flex-1 flex-col p-4">
            <Link
              href={`/services/${s.id}`}
              className="text-sm font-extrabold leading-snug after:absolute after:inset-0 after:z-0"
            >
              {s.title}
            </Link>
            {s.description && (
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-quiet">{s.description}</p>
            )}

            <div className="mt-2.5 flex items-center justify-between gap-2">
              <p className="text-sm font-extrabold" style={{ color: "var(--km-accent)" }}>
                {s.rateNote ?? "Ask for a quote"}
              </p>
              <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold text-quiet transition group-hover:text-body">
                View work
                <ArrowRight className="h-3 w-3 transition-transform duration-300 group-hover:translate-x-0.5" />
              </span>
            </div>

            <div className="relative z-10 mt-auto flex items-center justify-between gap-3 pt-4">
              <span className="flex min-w-0 items-center gap-1.5 text-[11px] font-bold text-quiet">
                <BadgeCheck className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--km-primary)" }} />
                <span className="truncate">{s.sellerName}</span>
              </span>
              <a
                href={`tel:${s.sellerPhone}`}
                className="tap inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ink px-3.5 py-2 text-[11px] font-extrabold text-white transition hover:bg-ink2"
              >
                <Phone className="h-3.5 w-3.5" /> Call
              </a>
            </div>
          </div>
        </div>
      ))}

      <Link
        href="/services"
        className="card card-hover tap flex h-full min-h-40 flex-col items-center justify-center gap-2 border border-dashed border-line2 bg-transparent p-6 text-center"
      >
        <span className="tint flex h-11 w-11 items-center justify-center rounded-full">
          <ArrowRight className="h-5 w-5" />
        </span>
        <span className="text-sm font-extrabold">Offer a service</span>
        <span className="text-[11px] text-quiet">
          List your trade for free. Customers call you directly.
        </span>
      </Link>
    </div>
  );
}
