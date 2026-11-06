import { CheckoutClient } from "@/components/checkout/CheckoutClient";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const user = await getSessionUser();
  return (
    <div className="mx-auto max-w-2xl px-4">
      <CheckoutClient
        prefill={user ? { name: user.name, phone: user.phone } : null}
      />
    </div>
  );
}
