import { z } from "zod";
import { TICKET_PRIORITIES, TICKET_STATUSES } from "./ticket.types";
import { parseRepeat } from "./repeat";

/**
 * Validation for ticket requests. The API routes use these to reject bad
 * input before it reaches the service layer; the browser uses the inferred
 * types so both sides agree on the shape.
 */

const title = z.string().trim().min(1, "Give the ticket a title.").max(200);
const description = z.string().max(10_000);
export const isoDateTime = z.string().datetime({ offset: true });
/** A calendar day, YYYY-MM-DD, that really exists (no 2026-02-30). */
export const isoDay = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-12-31.")
  .refine((v) => {
    const d = new Date(`${v}T00:00:00.000Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
  }, "That date doesn't exist.");
/** A repeat rule in its text form (see repeat.ts). */
export const repeatRule = z
  .string()
  .max(40)
  .refine((v) => parseRepeat(v) !== null, "That isn't a repeat rule.");
const durationMinutes = z
  .number()
  .int()
  .min(5)
  .max(12 * 60);

export const createTicketSchema = z.object({
  title,
  description: description.optional(),
  status: z.enum(TICKET_STATUSES).optional(),
  priority: z.enum(TICKET_PRIORITIES).optional(),
  scheduledStart: isoDateTime.nullable().optional(),
  durationMinutes: durationMinutes.optional(),
  dueDate: isoDay.nullable().optional(),
  parentId: z.string().min(1).optional(),
  repeat: repeatRule.nullable().optional(),
});
export type CreateTicketInput = z.infer<typeof createTicketSchema>;

export const updateTicketSchema = z
  .object({
    title,
    description,
    status: z.enum(TICKET_STATUSES),
    priority: z.enum(TICKET_PRIORITIES),
    scheduledStart: isoDateTime.nullable(),
    durationMinutes,
    dueDate: isoDay.nullable(),
    repeat: repeatRule.nullable(),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Send at least one field to change.");
export type UpdateTicketInput = z.infer<typeof updateTicketSchema>;

const noteBody = z.string().trim().min(1, "A note can't be empty.").max(5_000);

export const addNoteSchema = z.object({ body: noteBody });
export type AddNoteInput = z.infer<typeof addNoteSchema>;

export const updateNoteSchema = z.object({ body: noteBody }).strict();
export type UpdateNoteInput = z.infer<typeof updateNoteSchema>;

/**
 * List query. "active" = everything not done, plus work finished in the last
 * two weeks. A from/to range returns tickets scheduled in that window.
 */
export const listTicketsQuerySchema = z
  .object({
    scope: z.enum(["active", "range"]).default("active"),
    from: isoDateTime.optional(),
    to: isoDateTime.optional(),
  })
  .refine((q) => q.scope !== "range" || (q.from && q.to), "A range needs both from and to.");
export type ListTicketsQuery = z.infer<typeof listTicketsQuerySchema>;
