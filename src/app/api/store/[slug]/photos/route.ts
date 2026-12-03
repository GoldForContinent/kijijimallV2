import { NextResponse } from "next/server";
import { db } from "@/db";
import { stores, storePhotos } from "@/db/schema";
import { and, asc, desc, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";
import { rejectCrossSite } from "@/lib/csrf";
import { normaliseImageUrl } from "@/lib/imageValidation";

export const dynamic = "force-dynamic";

/* Resolve the store by slug and, for mutating operations, verify the
   signed-in user is the store's owner (or an admin). */
async function resolveStoreAndUser(slug: string) {
  const [store] = await db.select().from(stores).where(eq(stores.slug, slug));
  if (!store) return { error: "Store not found", store: null, user: null } as const;

  const user = await getSessionUser();
  let isOwner = false;
  if (user) {
    isOwner = user.role === "admin" || user.storeId === store.id || store.ownerId === user.id;
  }
  return { error: null, store, user, isOwner } as const;
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const [store] = await db.select().from(stores).where(eq(stores.slug, slug));
  if (!store) return NextResponse.json({ ok: false, error: "Store not found" }, { status: 404 });

  const photos = await db
    .select()
    .from(storePhotos)
    .where(eq(storePhotos.storeId, store.id))
    .orderBy(asc(storePhotos.sortOrder));

  return NextResponse.json({ ok: true, photos });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const { slug } = await params;
  const { store, user, isOwner, error } = await resolveStoreAndUser(slug);
  if (error) return NextResponse.json({ ok: false, error }, { status: 404 });
  if (!user) return NextResponse.json({ ok: false, error: "Not signed in" }, { status: 401 });
  if (!isOwner) return NextResponse.json({ ok: false, error: "Not the store owner" }, { status: 403 });

  let body: { image?: string; caption?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }
  if (!body.image) return NextResponse.json({ ok: false, error: "Image URL required" }, { status: 400 });
  const image = normaliseImageUrl(body.image);
  if (!image)
    return NextResponse.json(
      { ok: false, error: "Use an https image link from an approved host." },
      { status: 400 }
    );
  const caption =
    typeof body.caption === "string" ? body.caption.trim().slice(0, 120) || null : null;

  const [photo] = await db
    .insert(storePhotos)
    .values({
      storeId: store.id,
      image,
      caption,
      sortOrder: 0,
    })
    .returning();

  return NextResponse.json({ ok: true, photo });
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  const { slug } = await params;
  const { store, user, isOwner, error } = await resolveStoreAndUser(slug);
  if (error) return NextResponse.json({ ok: false, error }, { status: 404 });
  if (!user) return NextResponse.json({ ok: false, error: "Not signed in" }, { status: 401 });
  if (!isOwner) return NextResponse.json({ ok: false, error: "Not the store owner" }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const id = Number(searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0)
    return NextResponse.json({ ok: false, error: "Valid photo id required" }, { status: 400 });

  const [existing] = await db
    .select()
    .from(storePhotos)
    .where(and(eq(storePhotos.id, id), eq(storePhotos.storeId, store.id)));
  if (!existing) return NextResponse.json({ ok: false, error: "Photo not found" }, { status: 404 });

  await db.delete(storePhotos).where(eq(storePhotos.id, id));
  return NextResponse.json({ ok: true });
}
