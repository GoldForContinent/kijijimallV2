import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

const csp = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  // NOTE: do not add a hash/nonce here. When any hash source is present,
  // browsers ignore 'unsafe-inline', which blocks Next's own inline
  // bootstrap/RSC scripts and leaves the app unhydrated (blank interactions).
  // React Refresh uses eval in development only; production does not need it.
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
  // 'unsafe-inline' is still needed for Next's inline bootstrap, but inline
  // event-handler attributes (onclick=…) have no business in this app.
  "script-src-attr 'none'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.supabase.co https://*.supabase.in https://images.unsplash.com https://unpkg.com https://*.tile.openstreetmap.org",
  "font-src 'self' data:",
  "connect-src 'self' https://*.supabase.co https://*.supabase.in https://*.tile.openstreetmap.org https://tile.openstreetmap.org",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=(), usb=()" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
  { key: "Content-Security-Policy", value: csp },
  ...(isProd ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }] : []),
];

/* Sign-in, signup and session responses must never be cached by a shared
   proxy. The session cookie is HttpOnly, but the JSON body can still contain
   account details. */
const authPaths = [
  "/api/login",
  "/api/signup",
  "/api/resend-verification",
  "/api/session",
  "/api/password",
  "/api/mfa",
  "/api/forgot-password",
  "/api/reset-password",
  "/auth/callback",
  "/auth/recovery",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
];

const nextConfig: NextConfig = {
  // Do not advertise the framework version in response headers.
  poweredByHeader: false,
  // Product photos live in Supabase Storage (CDN) or local /img - allow the optimizer.
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "fvmubuvujowmhotxjcak.supabase.co" },
      { protocol: "https", hostname: "images.unsplash.com" },
    ],
    formats: ["image/avif", "image/webp"],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      ...authPaths.map((source) => ({
        source,
        headers: [
          { key: "Cache-Control", value: "no-store, max-age=0" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      })),
    ];
  },
};

export default nextConfig;
