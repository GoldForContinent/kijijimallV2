import { redirect } from "next/navigation";
import { privatePageMetadata } from "@/lib/seo";
import { Store } from "lucide-react";
import { getSessionUser } from "@/lib/session";
import { VendorClient } from "@/components/vendor/VendorClient";

export const dynamic = "force-dynamic";

export const metadata = privatePageMetadata("Vendor dashboard");

export default async function VendorPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role === "customer") redirect("/");
  if (user.role === "rider") redirect("/rider");

  return (
    <div className="mx-auto max-w-4xl px-4">
      <div className="mt-8 flex items-center gap-3.5">
        <span
          className="flex h-12 w-12 items-center justify-center rounded-(--radius-md) text-white shadow-sm"
          style={{ background: "var(--km-primary)" }}
        >
          <Store className="h-6 w-6" />
        </span>
        <div>
          <p className="eyebrow mb-1">Your shop</p>
          <h1 className="font-display text-2xl font-extrabold tracking-tight">Vendor dashboard</h1>
          <p className="text-sm text-quiet">Signed in as {user.name}</p>
        </div>
      </div>
      <div className="mt-6 pb-8">
        <VendorClient />
      </div>
    </div>
  );
}
