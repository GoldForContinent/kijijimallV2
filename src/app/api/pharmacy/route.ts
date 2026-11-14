import { NextResponse } from "next/server";
import { db } from "@/db";
import { consultations, orders, products, stores, businessTypes } from "@/db/schema";
import { and, desc, eq, sql } from "drizzle-orm";
import { getSessionUser } from "@/lib/session";
import { rejectCrossSite } from "@/lib/csrf";

export const dynamic = "force-dynamic";

/* A prescription photo is a data-URL. Keep it small so the local demo
   database doesn't balloon and requests stay snappy. */
const MAX_IMAGE_CHARS = 900_000;

function makeRef() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `RX-${out}`;
}

/* ---------- customer side: start a consultation or send a prescription ---------- */

export async function POST(req: Request) {
  const csrf = rejectCrossSite(req);
  if (csrf) return csrf;
  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }

  const storeId = Number(body.storeId);
  if (!storeId) return NextResponse.json({ ok: false, error: "Which pharmacy?" }, { status: 400 });

  const [store] = await db.select().from(stores).where(eq(stores.id, storeId));
  if (!store) return NextResponse.json({ ok: false, error: "Pharmacy not found" }, { status: 404 });

  const [bt] = await db.select().from(businessTypes).where(eq(businessTypes.id, store.businessTypeId));
  if (bt?.flowType !== "pharmacy")
    return NextResponse.json({ ok: false, error: "This store does not take consultations." }, { status: 400 });

  const kind = body.kind === "prescription" ? "prescription" : "consult";
  const name = String(body.name ?? "").trim();
  const phone = String(body.phone ?? "").replace(/\s/g, "");
  const symptoms = String(body.symptoms ?? "").trim();
  const image = typeof body.image === "string" && body.image.startsWith("data:image") ? body.image : null;

  if (name.length < 2) return NextResponse.json({ ok: false, error: "Tell the pharmacist your name." }, { status: 400 });
  if (phone.length < 9) return NextResponse.json({ ok: false, error: "Enter a phone number the pharmacist can call back." }, { status: 400 });
  if (kind === "consult" && symptoms.length < 5)
    return NextResponse.json({ ok: false, error: "Describe your symptoms so the pharmacist can help." }, { status: 400 });
  if (kind === "prescription" && !image)
    return NextResponse.json({ ok: false, error: "Upload a photo of the prescription." }, { status: 400 });
  if (image && image.length > MAX_IMAGE_CHARS)
    return NextResponse.json({ ok: false, error: "That image is too large — try a smaller photo." }, { status: 400 });

  const user = await getSessionUser();
  const ref = makeRef();
  await db.insert(consultations).values({
    storeId,
    userId: user?.id ?? null,
    ref,
    kind,
    customerName: name,
    customerPhone: phone,
    symptoms: symptoms || null,
    prescriptionImage: image,
    status: "pending",
    items: [],
  });

  return NextResponse.json({ ok: true, ref });
}

/* ---------- customer side: check on a request ---------- */

export async function GET(req: Request) {
  const url = new URL(req.url);
  const ref = url.searchParams.get("ref");
  const storeId = url.searchParams.get("storeId");
  if (!ref) return NextResponse.json({ ok: false, error: "Missing reference" }, { status: 400 });

  const [row] = await db.select().from(consultations).where(eq(consultations.ref, ref));
  if (!row) return NextResponse.json({ ok: false, error: "No request with that reference" }, { status: 404 });
  if (storeId && Number(storeId) !== row.storeId)
    return NextResponse.json({ ok: false, error: "No request with that reference" }, { status: 404 });

  return NextResponse.json({
    ok: true,
    data: {
      ref: row.ref,
      kind: row.kind,
      status: row.status,
      customerName: row.customerName,
      note: row.pharmacistNote,
      items: row.items,
      createdAt: row.createdAt.toISOString(),
    },
  });
}
