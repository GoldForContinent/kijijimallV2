import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseCallbackClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/auth-core/redirect";
import { appOrigin } from "@/lib/auth-core/origin";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const origin = appOrigin(req);
  const code = url.searchParams.get("code");
  const next = safeNextPath(url.searchParams.get("next"));

  if (!code) {
    return NextResponse.redirect(new URL("/login?error=verification-failed", origin));
  }

  const response = NextResponse.redirect(new URL(next, origin));

  try {
    const supabase = createSupabaseCallbackClient(req, response);
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw error;
    return response;
  } catch (e) {
    console.warn("[auth] email confirmation failed:", (e as Error).message);
    return NextResponse.redirect(new URL("/login?error=verification-failed", origin));
  }
}
