import { z } from "zod";
import { isoDateTime } from "@/features/tickets/ticket.schemas";

/** The most tickets one plan can place or take back. */
export const MAX_PLAN_ITEMS = 50;

/**
 * The plan the person accepted (DB-31), or the one they want to take back.
 * Each item is a ticket and the start time the preview gave it.
 */
export const planItemsSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            ticketId: z.string().min(1),
            scheduledStart: isoDateTime,
            // The earlier time of missed work being planned again (DB-201).
            // Undo puts it back there instead of leaving it unplanned.
            from: isoDateTime.optional(),
          })
          .strict(),
      )
      .min(1, "There is nothing to plan.")
      .max(MAX_PLAN_ITEMS, `A plan can hold at most ${MAX_PLAN_ITEMS} tickets.`),
  })
  .strict();
export type PlanItemsInput = z.infer<typeof planItemsSchema>;
