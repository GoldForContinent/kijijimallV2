import { getSessionUser } from "@/lib/session";
import { privatePageMetadata } from "@/lib/seo";
import { getAdminViewMode } from "@/lib/adminView";
import { redirect } from "next/navigation";
import { AccountClient } from "@/components/account/AccountClient";
import type { Tab } from "@/components/account/accountTypes";

export const dynamic = "force-dynamic";

export const metadata = privatePageMetadata("My account");

const TABS: Tab[] = [
  "profile",
  "addresses",
  "orders",
  "favourites",
  "notifications",
  "reviews",
  "posts",
  "security",
  "settings",
];

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[]; mfa?: string | string[] }>;
}) {
  const [user, adminView, query] = await Promise.all([
    getSessionUser(),
    getAdminViewMode(),
    searchParams,
  ]);
  if (!user) redirect("/login?next=%2Faccount");

  const tab = first(query.tab);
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
      initialTab={TABS.includes(tab as Tab) ? (tab as Tab) : "profile"}
      mfaRequired={user.role === "admin" && first(query.mfa) === "required"}
    />
  );
}
