import { CheckoutClient } from "@/components/checkout/CheckoutClient";
import { privatePageMetadata } from "@/lib/seo";
import { getSessionUser } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export const metadata = privatePageMetadata("Checkout");

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string }>;
}) {
  const [query, user, settings] = await Promise.all([searchParams, getSessionUser(), getSettings()]);

  if (!user) {
    const next = query.from ? `/checkout?from=${encodeURIComponent(query.from)}` : "/checkout";
    redirect(`/login?next=${encodeURIComponent(next)}`);
  }

  return (
    <div className="mx-auto max-w-2xl px-4">
      <CheckoutClient
        prefill={{ name: user.name, phone: user.phone }}
        payOnDeliveryEnabled={settings.payOnDeliveryEnabled}
      />
    </div>
  );
}
