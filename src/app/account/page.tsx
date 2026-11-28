import { getSessionUser } from "@/lib/session";
import { privatePageMetadata } from "@/lib/seo";
import { getAdminViewMode } from "@/lib/adminView";
import { redirect } from "next/navigation";
import { AccountClient } from "@/components/account/AccountClient";

export const dynamic = "force-dynamic";

export const metadata = privatePageMetadata("My account");

export default async function AccountPage() {
  const [user, adminView] = await Promise.all([getSessionUser(), getAdminViewMode()]);
  if (!user) redirect("/login?next=%2Faccount");
  return (
    <AccountClient
      user={{
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        sex: user.sex,
        dateOfBirth: user.dateOfBirth,
        role: user.role,
      }}
      adminView={user.role === "admin" ? adminView : undefined}
    />
  );
}