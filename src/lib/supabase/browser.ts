"use client";

import { createBrowserClient } from "@supabase/ssr";

/**
 * Browser client for auth links that arrive with tokens in the URL fragment.
 * It stores the resulting session in cookies so the server can read it on the
 * next request. Automatic URL detection is off because the recovery page
 * parses and validates the fragment itself.
 */
export function createSupabaseBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) throw new Error("Supabase browser configuration is missing");
  return createBrowserClient(url, key, {
    auth: { detectSessionInUrl: false },
  });
}
