import { privatePageMetadata } from "@/lib/seo";
import { ForgotPasswordClient } from "@/components/community/ForgotPasswordClient";

export const dynamic = "force-dynamic";

export const metadata = privatePageMetadata("Reset password");

export default function ForgotPasswordPage() {
  return <ForgotPasswordClient />;
}
