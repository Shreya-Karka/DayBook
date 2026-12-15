import { z } from "zod";

/** ?week=YYYY-MM-DD, the week's first day. */
export const reviewQuerySchema = z
  .object({
    week: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-12-14.")
      .refine((d) => !Number.isNaN(Date.parse(`${d}T00:00:00Z`)), "That date doesn't exist."),
  })
  .strict();
