import { z } from "zod";

// County validation
export const CountyFormSchema = z.object({
  name: z.string().min(2, "County name required"),
  code: z.string().min(2, "County code required").max(10),
});

// Zone validation
export const ZoneFormSchema = z.object({
  name: z.string().min(2, "Zone name required"),
  slug: z
    .string()
    .min(2, "Zone slug required")
    .max(50)
    .regex(/^[a-z0-9-]+$/, "Slug must contain only lowercase letters, numbers, or hyphens"),
});

// Type exports
export type CountyFormValues = z.infer<typeof CountyFormSchema>;
export type ZoneFormValues = z.infer<typeof ZoneFormSchema>;