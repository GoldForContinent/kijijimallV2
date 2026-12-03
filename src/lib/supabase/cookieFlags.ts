/* ==========================================================================
   Supabase SSR auth cookies.

   @supabase/ssr defaults every auth cookie to httpOnly:false so its browser
   client can read and refresh the token. This app refreshes the session in
   middleware instead, so the browser never needs to read it. Forcing HttpOnly
   removes the easiest way for an XSS bug to walk away with a session.

   `secure` is tied to production so local http:// development still works.
   ========================================================================== */

export function hardenedSupabaseCookieFlags(
  isProduction = process.env.NODE_ENV === "production"
) {
  return {
    path: "/",
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isProduction,
  };
}
