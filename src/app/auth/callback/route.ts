import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseCallbackClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/auth-core/redirect";
import { appOrigin } from "@/lib/auth-core/origin";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const origin = appOrigin(req);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  const next = safeNextPath(url.searchParams.get("next"));

  if (!code && !tokenHash) {
    /* Recovery links from the implicit flow carry their tokens in the URL
       fragment. The server never sees the fragment, but it survives this
       redirect, so a small client page can finish the sign-in. */
    return NextResponse.redirect(
      new URL(`/auth/recovery?next=${encodeURIComponent(next)}`, origin)
    );
  }

  const response = NextResponse.redirect(new URL(next, origin));

  try {
    const supabase = createSupabaseCallbackClient(req, response);
    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) throw error;
    } else if (tokenHash && type) {
      /* Some Supabase email templates land with token_hash instead of a PKCE
         code. Accept both so confirmation and recovery links keep working. */
      const { error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: type as "signup" | "invite" | "magiclink" | "recovery" | "email_change" | "email",
      });
      if (error) throw error;
    } else {
      throw new Error("missing verification token");
    }
    return response;
  } catch (e) {
    console.warn("[auth] email confirmation failed:", (e as Error).message);
    return NextResponse.redirect(new URL("/login?error=verification-failed", origin));
  }
}
