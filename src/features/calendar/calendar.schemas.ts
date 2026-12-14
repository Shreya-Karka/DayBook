import { z } from "zod";

const MAX_RANGE_DAYS = 42;

export const busyQuerySchema = z
  .object({
    from: z.string().datetime({ offset: true }),
    to: z.string().datetime({ offset: true }),
  })
  .refine((q) => new Date(q.to) > new Date(q.from), "`to` must be after `from`.")
  .refine(
    (q) => new Date(q.to).getTime() - new Date(q.from).getTime() <= MAX_RANGE_DAYS * 86_400_000,
    `Ask for at most ${MAX_RANGE_DAYS} days at a time.`,
  );
export type BusyQuery = z.infer<typeof busyQuerySchema>;
