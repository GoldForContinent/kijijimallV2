"use client";

import { useState } from "react";

const COLORS = ["#0E8F63", "#E8611C", "#D99F14", "#0E1512", "#D92D46"];

interface Bit {
  left: number;
  delay: number;
  color: string;
  rot: number;
}

/**
 * Confetti is generated client-side only (after mount) so the SSR markup
 * stays stable and never causes hydration mismatches.
 */
export function Confetti({ count = 28 }: { count?: number }) {
  const [bits] = useState<Bit[]>(() =>
    Array.from({ length: count }, (_, i) => ({
      left: Math.random() * 100,
      delay: Math.random() * 0.7,
      color: COLORS[i % COLORS.length],
      rot: Math.random() * 360,
    }))
  );

  if (bits.length === 0) return null;

  return (
    <div aria-hidden>
      {bits.map((b, i) => (
        <span
          key={i}
          className="confetti-bit"
          style={{
            left: `${b.left}%`,
            background: b.color,
            animationDelay: `${b.delay}s`,
            transform: `rotate(${b.rot}deg)`,
          }}
        />
      ))}
    </div>
  );
}
