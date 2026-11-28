import { redirect } from "next/navigation";
import { privatePageMetadata } from "@/lib/seo";
import { getSessionUser } from "@/lib/session";
import { currentAgreement, vendorAgreementStatus } from "@/lib/agreement";
import { AgreementAccept } from "@/components/vendor/AgreementAccept";
import { Notice } from "@/components/ui";

export const dynamic = "force-dynamic";

export const metadata = privatePageMetadata("Vendor agreement");

export default async function VendorAgreementPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role === "customer") redirect("/");

  const version = await currentAgreement();
  if (!version) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <Notice icon={<span className="text-lg">!</span>} tone="warn">
          There is no vendor agreement version open for acceptance yet. Your account manager will let you
          know when the reviewed version is published.
        </Notice>
      </div>
    );
  }

  const storeId = user.storeId ?? null;
  const status = storeId ? await vendorAgreementStatus(storeId) : null;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 pb-14">
      <AgreementAccept
        version={version.version}
        title={version.title}
        body={version.body}
        accepted={status?.accepted ?? false}
        acceptedAt={status?.acceptedAt?.toISOString() ?? null}
        acceptedVersion={status?.acceptedVersion ?? null}
        vendorName={user.name}
      />
    </div>
  );
}
