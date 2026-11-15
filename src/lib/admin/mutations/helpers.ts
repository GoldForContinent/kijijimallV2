import { db } from "@/db";
import { settings } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function upsertSetting(key: string, value: string) {
  const rows = await db.select().from(settings).where(eq(settings.key, key));
  if (rows[0]) {
    await db.update(settings).set({ value }).where(eq(settings.key, key));
  } else {
    await db.insert(settings).values({ key, value });
  }
}
