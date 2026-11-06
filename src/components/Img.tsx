"use client";

import { useState } from "react";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Image with a branded fallback when the source fails or is missing.
 * `zoom` adds a slow scale on hover for cards that opt into it.
 */
export function Img({
  src,
  alt,
  className,
  imgClassName,
  eager = false,
  zoom = false,
}: {
  src?: string | null;
  alt: string;
  className?: string;
  imgClassName?: string;
  eager?: boolean;
  zoom?: boolean;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div className={cn("relative overflow-hidden bg-ink2", className)}>
      {!failed && src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          loading={eager ? "eager" : "lazy"}
          onError={() => setFailed(true)}
          className={cn(
            "h-full w-full object-cover",
            zoom && "transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06]",
            imgClassName
          )}
        />
      ) : (
        <div className="wash flex h-full w-full items-center justify-center">
          <ImageOff className="h-7 w-7 text-white/25" />
        </div>
      )}
    </div>
  );
}
