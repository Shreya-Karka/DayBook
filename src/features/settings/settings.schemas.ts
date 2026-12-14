import { z } from "zod";

const minuteOfDay = z
  .number()
  .int()
  .min(0)
  .max(24 * 60);

export const updateSettingsSchema = z
  .object({
    workdayStartMin: minuteOfDay,
    workdayEndMin: minuteOfDay,
    workDays: z.array(z.number().int().min(0).max(6)).min(1).max(7),
    timeZone: z.string().min(1).max(64),
  })
  .partial()
  .strict()
  .refine(
    (s) =>
      s.workdayStartMin === undefined ||
      s.workdayEndMin === undefined ||
      s.workdayEndMin - s.workdayStartMin >= 30,
    "The workday has to end at least 30 minutes after it starts.",
  );
export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
