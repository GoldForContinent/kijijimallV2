import { CheckoutClient } from "@/components/checkout/CheckoutClient";
import { getSessionUser } from "@/lib/session";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const [user, settings] = await Promise.all([getSessionUser(), getSettings()]);
  return (
    <div className="mx-auto max-w-2xl px-4">
      <CheckoutClient
        prefill={user ? { name: user.name, phone: user.phone } : null}
        payOnDeliveryEnabled={settings.payOnDeliveryEnabled}
      />
    </div>
  );
}
