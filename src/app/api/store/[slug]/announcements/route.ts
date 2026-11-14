import { NextResponse } from "next/server";
import { db } from "@/db";
import { stores, storeAnnouncements, users } from "@/db/schema";
import { and, asc, desc, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";
import { rejectCrossSite } from "@/lib/csrf";

export const dynamic = "force-dynamic";

async function resolveStoreAndUser(slug: string) {
  const [store] = await db.select().from(stores).where(eq(stores.slug, slug));
  if (!store) return { error: "Store not found", store: null, user: null, isOwner: false } as const;

  const user = await getSessionUser();
  let isOwner = false;
  if (user) {
    isOwner =
      user.role === "admin" ||
      user.storeId === store.id ||
      store.ownerId === user.id;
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

  const announcements = await db
    .select()
    .from(storeAnnouncements)
    .where(and(eq(storeAnnouncements.storeId, store.id), eq(storeAnnouncements.isActive, true)))
    .orderBy(desc(storeAnnouncements.priority), desc(storeAnnouncements.createdAt));

  return NextResponse.json({ ok: true, announcements });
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

  let body: { title?: string; message?: string; priority?: number; expiresAt?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }
  if (!body.title || !body.message)
    return NextResponse.json({ ok: false, error: "Title and message required" }, { status: 400 });

  const [announcement] = await db
    .insert(storeAnnouncements)
    .values({
      storeId: store.id,
      title: body.title,
      message: body.message,
      priority: typeof body.priority === "number" ? body.priority : 0,
      expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
      isActive: true,
    })
    .returning();

  return NextResponse.json({ ok: true, announcement });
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
    return NextResponse.json({ ok: false, error: "Valid announcement id required" }, { status: 400 });

  const [existing] = await db
    .select()
    .from(storeAnnouncements)
    .where(and(eq(storeAnnouncements.id, id), eq(storeAnnouncements.storeId, store.id)));
  if (!existing) return NextResponse.json({ ok: false, error: "Announcement not found" }, { status: 404 });

  await db.delete(storeAnnouncements).where(eq(storeAnnouncements.id, id));
  return NextResponse.json({ ok: true });
}
