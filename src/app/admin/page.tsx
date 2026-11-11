import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { AdminClient } from "@/components/admin/AdminClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/");

  return (
    <div className="mx-auto max-w-7xl px-4">
      <div className="mt-6 flex items-center gap-3.5">
        <span
          className="flex h-11 w-11 items-center justify-center rounded-(--radius-md) text-white shadow-sm"
          style={{ background: "var(--km-primary)" }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </svg>
        </span>
        <div>
          <p className="eyebrow mb-0.5">Operations Command Center</p>
          <h1 className="font-display text-xl font-extrabold tracking-tight md:text-2xl">Platform Admin</h1>
          <p className="text-xs text-quiet">Signed in as {user.name}</p>
        </div>
      </div>
      <div className="mt-5 pb-12">
        <AdminClient adminName={user.name} adminId={user.id} />
      </div>
    </div>
  );
}
