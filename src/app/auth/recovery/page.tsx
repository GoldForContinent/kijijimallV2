import { privatePageMetadata } from "@/lib/seo";
import { safeNextPath } from "@/lib/auth-core/redirect";
import { RecoverySessionClient } from "@/components/community/RecoverySessionClient";

export const dynamic = "force-dynamic";

export const metadata = privatePageMetadata("Reset password");

export default async function RecoveryPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const query = await searchParams;
  const raw = Array.isArray(query.next) ? query.next[0] : query.next;
  const next = safeNextPath(raw, "/reset-password");

  return <RecoverySessionClient next={next} />;
}
