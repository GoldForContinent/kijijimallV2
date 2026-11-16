import { pgTable, serial, varchar, integer, timestamp } from "drizzle-orm/pg-core";
import { counties } from "./counties";

export const zones = pgTable("zones", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }), // e.g., "Rafiki", "Bondeni"
  county_id: integer("county_id").references(() => counties.id), // NEW: optional county linkage
  slug: varchar("slug", { length: 50 }), // e.g., "rafiki", "bondeni"
  created_at: timestamp("created_at").defaultNow(),
  updated_at: timestamp("updated_at").defaultNow(),
});

// Export type for type safety
export type Zone = {
  id: number;
  name: string;
  countyId: number;
  slug: string;
  createdAt: string;
  updatedAt: string;
};