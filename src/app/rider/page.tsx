import { redirect } from "next/navigation";
import { privatePageMetadata } from "@/lib/seo";
import { Bike } from "lucide-react";
import { getSessionUser } from "@/lib/session";
import { RiderClient } from "@/components/rider/RiderClient";

export const dynamic = "force-dynamic";

export const metadata = privatePageMetadata("Rider dashboard");

export default async function RiderPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role === "customer") redirect("/");
  if (user.role === "vendor") redirect("/vendor");
  if (user.role !== "rider" && user.role !== "admin") redirect("/");

  return (
    <div className="mx-auto max-w-2xl px-4">
      <div className="mt-6 flex items-center gap-3.5">
        <span
          className="flex h-11 w-11 items-center justify-center rounded-(--radius-md) text-white shadow-sm"
          style={{ background: "var(--km-primary)" }}
        >
          <Bike className="h-5 w-5" />
        </span>
        <div>
          <p className="eyebrow mb-0.5">Boda fleet</p>
          <h1 className="font-display text-xl font-extrabold tracking-tight md:text-2xl">Rider dashboard</h1>
          <p className="text-xs text-quiet">Signed in as {user.name}</p>
        </div>
      </div>
      <div className="mt-5 pb-10">
        <RiderClient />
      </div>
    </div>
  );
}
