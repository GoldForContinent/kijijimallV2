import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Product photos live in Supabase Storage (CDN) or local /img — allow the optimizer.
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**.supabase.co" },
      { protocol: "https", hostname: "**.supabase.in" },
      { protocol: "https", hostname: "images.unsplash.com" },
    ],
    formats: ["image/avif", "image/webp"],
  },
};

export default nextConfig;
