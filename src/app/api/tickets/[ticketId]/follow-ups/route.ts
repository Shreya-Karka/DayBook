import { requireUserId } from "@/server/auth/session";
import { ok, parseBody, route, type RouteContext } from "@/server/http/route";
import { createTicketSchema } from "@/features/tickets/ticket.schemas";
import * as tickets from "@/features/tickets/ticket.service";

type Ctx = RouteContext<{ ticketId: string }>;

/** POST /api/tickets/:id/follow-ups: create a new ticket linked to this one. */
export const POST = route(async (req, { params }: Ctx) => {
  const userId = await requireUserId();
  const { ticketId } = await params;
  const input = await parseBody(req, createTicketSchema.omit({ parentId: true }).strict());
  return ok(await tickets.createFollowUp(userId, ticketId, input), 201);
});
