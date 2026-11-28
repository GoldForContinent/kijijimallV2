import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, KeyRound, ShieldCheck } from "lucide-react";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { housing, housingPhotos } from "@/db/schema";
import { getSessionUser } from "@/lib/session";
import { HousingPhotoManager } from "@/components/housing/HousingPhotoManager";
import { Badge, Notice } from "@/components/ui";
import { ksh } from "@/lib/utils";
import { privatePageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

/* The manage page is a private link; keep it out of search indexes. */
export const metadata = privatePageMetadata("Manage housing photos");

export default async function ManageHousingPhotosPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { id } = await params;
  const { token = "" } = await searchParams;
  const housingId = Number(id);
  if (!Number.isInteger(housingId) || housingId <= 0) notFound();

  const [house] = await db.select().from(housing).where(eq(housing.id, housingId));
  if (!house) notFound();

  const user = await getSessionUser();
  const isAdmin = user?.role === "admin";
  const isLandlord = Boolean(user && house.landlordUserId && user.id === house.landlordUserId);
  const validToken = Boolean(house.manageToken && token === house.manageToken);

  if (!isAdmin && !isLandlord && !validToken) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="card p-7 text-center">
          <KeyRound className="mx-auto h-9 w-9" style={{ color: "var(--km-primary)" }} />
          <h1 className="font-display mt-3 text-xl font-extrabold">This manage link isn&apos;t valid</h1>
          <p className="mt-2 text-sm leading-relaxed text-quiet">
            The private link that came with this listing is the only key to its photo tour. Ask the
            landlord for their link, or contact PataKaribu if you posted it and lost it.
          </p>
          <Link
            href={`/housing/${house.id}`}
            className="tap mt-4 inline-flex items-center gap-1 text-sm font-extrabold underline decoration-2 underline-offset-2"
            style={{ color: "var(--km-primary)" }}
          >
            <ArrowLeft className="h-4 w-4" /> Back to the listing
          </Link>
        </div>
      </div>
    );
  }

  const photoRows = await db
    .select()
    .from(housingPhotos)
    .where(eq(housingPhotos.housingId, house.id))
    .orderBy(asc(housingPhotos.sortOrder), asc(housingPhotos.id));

  const photos = photoRows.length
    ? photoRows.map((p) => ({ image: p.image, caption: p.caption }))
    : house.image
    ? [{ image: house.image, caption: "Cover" }]
    : [];

  return (
    <div className="mx-auto max-w-4xl px-4 pb-12">
      <Link
        href={`/housing/${house.id}`}
        className="tap mt-6 inline-flex items-center gap-1.5 text-xs font-extrabold text-quiet transition hover:text-body"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to listing
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-quiet">
            Landlord console{isAdmin ? " · admin override" : isLandlord ? " · signed in" : ""}
          </p>
          <h1 className="font-display mt-0.5 text-2xl font-extrabold">{house.title}</h1>
          <p className="mt-1 text-sm text-quiet">
            {house.address} · {ksh(house.rent)}/mo
          </p>
        </div>
        <Badge
          tone={house.status === "verified" ? "positive" : house.status === "rejected" ? "danger" : "warn"}
        >
          {house.status === "verified"
            ? "Verified"
            : house.status === "rejected"
            ? "Rejected"
            : "Pending review"}
        </Badge>
      </div>

      <Notice tone="brand" icon={<ShieldCheck className="h-4 w-4" />} className="mt-4">
        Keep this link private: anyone who has it can change your photos. Reordering also changes the
        cover photo on cards and search. Verification status is not affected.
      </Notice>

      <HousingPhotoManager
        houseId={house.id}
        token={validToken ? token : ""}
        title={house.title}
        initial={photos}
      />
    </div>
  );
}
