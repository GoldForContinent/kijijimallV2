import Link from "next/link";
import { privatePageMetadata } from "@/lib/seo";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ResetPasswordClient } from "@/components/community/ResetPasswordClient";

export const dynamic = "force-dynamic";

export const metadata = privatePageMetadata("Choose a new password");

export default async function ResetPasswordPage() {
  let email: string | null = null;
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    email = user?.email ?? null;
  } catch {
    /* Treated as an expired link below. */
  }

  if (!email) {
    return (
      <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rounded-(--radius-xl) border border-edge bg-surface p-8 text-center shadow-xl">
          <h1 className="font-display text-2xl font-extrabold tracking-tight">
            This link has expired
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-quiet">
            Password reset links work once and only for a short time. Request a fresh one and
            open it on this device.
          </p>
          <Link
            href="/forgot-password"
            className="mt-6 inline-flex rounded-full px-5 py-3 text-sm font-bold text-white"
            style={{ background: "var(--km-primary)" }}
          >
            Request a new link
          </Link>
        </div>
      </div>
    );
  }

  return <ResetPasswordClient email={email} />;
}
