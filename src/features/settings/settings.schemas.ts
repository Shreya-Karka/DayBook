import { z } from "zod";
import { LOCALES } from "@/i18n/config";

const minuteOfDay = z
  .number()
  .int()
  .min(0)
  .max(24 * 60);
const timeZone = z.string().min(1).max(64);

/**
 * PATCH /api/me/settings. Send only what changed. `timeZone` is the person's
 * own choice; `detectedTimeZone` is what the browser reports, and is used only
 * while the person hasn't chosen one.
 */
export const updateSettingsSchema = z
  .object({
    workdayStartMin: minuteOfDay,
    workdayEndMin: minuteOfDay,
    workDays: z.array(z.number().int().min(0).max(6)).min(1).max(7),
    lunchStartMin: minuteOfDay.nullable(),
    lunchEndMin: minuteOfDay.nullable(),
    timeZone,
    detectedTimeZone: timeZone,
    /** A language the app has, or null to follow the browser. */
    locale: z.enum(LOCALES).nullable(),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Send at least one setting to change.");
export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
