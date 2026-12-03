import "server-only";
import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { hardenedSupabaseCookieFlags } from "./cookieFlags";

function env(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

/** Cookie-aware anon client for the signed-in browser session. */
export async function createSupabaseServerClient() {
  const cookieStore = await cookies();
  return createServerClient(
    env("NEXT_PUBLIC_SUPABASE_URL"),
    env("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, {
                ...options,
                ...hardenedSupabaseCookieFlags(),
              });
            }
          } catch {
            /* Called from a Server Component: the cookie is refreshed by
               middleware instead. Safe to ignore here. */
          }
        },
      },
    }
  );
}

/**
 * Cookie-aware client for Route Handlers that redirect afterwards.
 *
 * Writing cookies through `cookies()` in a Route Handler works, but a redirect
 * response built separately can miss those mutations on some Next.js versions.
 * This variant writes the Supabase session cookies directly onto the response
 * we return, so an email-confirmation redirect keeps its signed-in session.
 */
export function createSupabaseCallbackClient(req: NextRequest, response: NextResponse) {
  return createServerClient(
    env("NEXT_PUBLIC_SUPABASE_URL"),
    env("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
    {
      cookies: {
        getAll() {
          return req.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value, options } of cookiesToSet) {
            req.cookies.set(name, value);
            response.cookies.set({
              name,
              value,
              ...options,
              ...hardenedSupabaseCookieFlags(),
            });
          }
        },
      },
    }
  );
}

/**
 * Stateless anon client for public auth actions such as sending a recovery
 * email. It never reads or writes the signed-in browser session.
 */
export function createSupabaseAnonClient() {
  return createClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("NEXT_PUBLIC_SUPABASE_ANON_KEY"), {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

/** Service-role client. SERVER ONLY — never import from a client component. */
export function createSupabaseAdminClient() {
  return createClient(
    env("NEXT_PUBLIC_SUPABASE_URL"),
    env("SUPABASE_SERVICE_ROLE_KEY"),
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}
