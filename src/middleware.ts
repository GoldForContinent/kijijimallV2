import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { hardenedSupabaseCookieFlags } from "@/lib/supabase/cookieFlags";

/**
 * Keeps Supabase Auth cookies fresh on every request. Without this, a session
 * can silently expire in Server Components (which cannot write cookies).
 * Only projects that have migrated accounts carry the sb-*-auth-token cookie
 * (possibly chunked as `.0`, `.1`), so legacy accounts skip the network call.
 */
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  /* Stable anonymous id for fair hot-deal rotation. Server Components can read
     it but not set it, so the middleware owns creation — including making the
     freshly generated id visible to the very first server render. */
  const visitorOptions = {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax" as const,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  };
  let visitorCookie: { name: string; value: string } | null = null;
  if (!request.cookies.get("km_visitor")?.value) {
    const value = crypto.randomUUID();
    request.cookies.set("km_visitor", value);
    visitorCookie = { name: "km_visitor", value };
    response = NextResponse.next({ request });
    response.cookies.set(visitorCookie.name, visitorCookie.value, visitorOptions);
  }

  const hasSupabaseCookie = request.cookies
    .getAll()
    .some((c) => /^sb-.+-auth-token(?:\.\d+)?$/.test(c.name));
  if (!hasSupabaseCookie) return response;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        if (visitorCookie) {
          response.cookies.set(visitorCookie.name, visitorCookie.value, visitorOptions);
        }
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, {
            ...options,
            ...hardenedSupabaseCookieFlags(),
          });
        }
      },
    },
  });

  await supabase.auth.getUser();
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
