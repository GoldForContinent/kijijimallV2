import { redirect } from "next/navigation";
import { privatePageMetadata } from "@/lib/seo";
import { getSessionUser } from "@/lib/session";
import { AdminClient } from "@/components/admin/AdminClient";

export const dynamic = "force-dynamic";

export const metadata = privatePageMetadata("Admin");

export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/");

  return <AdminClient adminName={user.name} adminId={user.id} />;
}
