import { pgTable, serial, varchar, timestamp } from "drizzle-orm/pg-core";

export const counties = pgTable("counties", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }), // e.g., "Nakuru", "Mombasa", "Nairobi"
  code: varchar("code", { length: 10 }), // e.g., "NAK", "MSB", "NBI"
  created_at: timestamp("created_at").defaultNow(),
  updated_at: timestamp("updated_at").defaultNow(),
});

// Export type for type safety
export type County = {
  id: number;
  name: string;
  code: string;
  createdAt: string;
  updatedAt: string;
};