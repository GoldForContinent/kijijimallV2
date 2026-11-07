import { getSessionUser } from "@/lib/session";
import { redirect } from "next/navigation";
import { AccountClient } from "@/components/account/AccountClient";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const user = await getSessionUser();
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
    />
  );
}