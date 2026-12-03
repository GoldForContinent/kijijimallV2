import { NextResponse } from "next/server";
import { and, count, desc, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { authEvents, consultations, orders, products, stores, businessTypes } from "@/db/schema";
import { getSessionUser } from "@/lib/session";
import { rejectCrossSite } from "@/lib/csrf";
import { clientIp } from "@/lib/clientIp";
import { validateImageDataUrl } from "@/lib/imageValidation";
import { maybePruneConsultations } from "@/lib/consultations/retention";

export const dynamic = "force-dynamic";

const PHARMACY_WINDOW_MS = 60 * 60 * 1000;
const MAX_PHARMACY_SUBMITS_PER_IP = 12;



async function tooManyPharmacySubmits(ip: string | null): Promise<boolean> {
  if (!ip) return false;
  const since = new Date(Date.now() - PHARMACY_WINDOW_MS);
  const [byIp] = await db
    .select({ n: count() })
    .from(authEvents)
    .where(and(eq(authEvents.identifier, `pharmacy:submit:ip:${ip}`), gte(authEvents.createdAt, since)));
  return Number(byIp?.n ?? 0) >= MAX_PHARMACY_SUBMITS_PER_IP;
}

async function recordPharmacySubmit(ip: string | null, userId: number | null) {
  if (!ip) return;
  try {
    await db.insert(authEvents).values({ identifier: `pharmacy:submit:ip:${ip}`, ip, success: true, userId });
  } catch {
    /* best effort */
  }
}

/* A prescription photo is a data-URL. Keep it small so the local demo
   database doesn't balloon and requests stay snappy. */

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
  const ip = clientIp(req);
  if (await tooManyPharmacySubmits(ip)) {
    return NextResponse.json({ ok: false, error: "Too many requests. Please try again later." }, { status: 429 });
  }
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
  const name = String(body.name ?? "").trim().slice(0, 80);
  const phone = String(body.phone ?? "").replace(/\s/g, "").slice(0, 24);
  const symptoms = String(body.symptoms ?? "").trim().slice(0, 1000);

  /* Accept only a real JPG/PNG/WebP data-URL, not anything that merely starts
     with "data:image". The helper also enforces the decoded byte cap. */
  const rawImage = typeof body.image === "string" && body.image ? body.image : null;
  const imageCheck = rawImage ? validateImageDataUrl(rawImage) : null;
  if (imageCheck && !imageCheck.ok) {
    return NextResponse.json({ ok: false, error: imageCheck.error }, { status: 400 });
  }
  const image = imageCheck?.ok ? imageCheck.value : null;

  if (name.length < 2) return NextResponse.json({ ok: false, error: "Tell the pharmacist your name." }, { status: 400 });
  if (phone.length < 9) return NextResponse.json({ ok: false, error: "Enter a phone number the pharmacist can call back." }, { status: 400 });
  if (kind === "consult" && symptoms.length < 5)
    return NextResponse.json({ ok: false, error: "Describe your symptoms so the pharmacist can help." }, { status: 400 });
  if (kind === "prescription" && !image)
    return NextResponse.json({ ok: false, error: "Upload a photo of the prescription." }, { status: 400 });

  const ref = makeRef();
  const user = await getSessionUser().catch(() => null);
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

  await recordPharmacySubmit(ip, user?.id ?? null);
  await maybePruneConsultations();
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
