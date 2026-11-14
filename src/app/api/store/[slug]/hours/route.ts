import { NextResponse } from "next/server";
import { db } from "@/db";
import { stores, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";
import { rejectCrossSite } from "@/lib/csrf";

export const dynamic = "force-dynamic";

interface DayHour {
  day: string;
  open: string;
  close: string;
  isClosed: boolean;
}

async function resolveStoreAndUser(slug: string) {
  const [store] = await db.select().from(stores).where(eq(stores.slug, slug));
  if (!store) return { error: "Store not found", store: null, user: null, isOwner: false } as const;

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
  const { store, error } = await resolveStoreAndUser(slug);
  if (error) return NextResponse.json({ ok: false, error }, { status: 404 });

  const hours: DayHour[] = Array.isArray(store.operatingHours) ? store.operatingHours : [];
  return NextResponse.json({ ok: true, hours });
}

export async function PUT(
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

  let body: { hours?: DayHour[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }

  if (!Array.isArray(body.hours) || body.hours.length === 0) {
    return NextResponse.json({ ok: false, error: "Hours array required" }, { status: 400 });
  }

  // Validate each day entry
  for (const h of body.hours) {
    if (!h.day || typeof h.open !== "string" || typeof h.close !== "string" || typeof h.isClosed !== "boolean") {
      return NextResponse.json({ ok: false, error: "Invalid hour entry" }, { status: 400 });
    }
  }

  await db
    .update(stores)
    .set({ operatingHours: body.hours as DayHour[] })
    .where(eq(stores.id, store.id));

  return NextResponse.json({ ok: true, hours: body.hours });
}
