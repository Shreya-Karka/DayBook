import type { UpdateTicketInput } from "./ticket.schemas";
import type { TicketDto } from "./ticket.types";

/**
 * Applies a change to a ticket in the browser before the server answers, so
 * the screen feels instant. The server's answer replaces this guess a moment later.
 */
export function applyPatch(t: TicketDto, patch: UpdateTicketInput, now = new Date()): TicketDto {
  const next: TicketDto = { ...t, ...patch, updatedAt: now.toISOString() };
  if (patch.status && patch.status !== t.status) {
    next.completedAt = patch.status === "DONE" ? now.toISOString() : null;
  }
  return next;
}

/** The patch that puts back what `patch` changed, for Undo. */
export function inversePatch(before: TicketDto, patch: UpdateTicketInput): UpdateTicketInput {
  const inverse: Record<string, unknown> = {};
  for (const key of Object.keys(patch) as (keyof UpdateTicketInput)[]) {
    inverse[key] = before[key];
  }
  return inverse as UpdateTicketInput;
}
