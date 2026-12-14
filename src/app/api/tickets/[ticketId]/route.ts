import { requireUserId } from "@/server/auth/session";
import { noContent, ok, parseBody, route, type RouteContext } from "@/server/http/route";
import { updateTicketSchema } from "@/features/tickets/ticket.schemas";
import * as tickets from "@/features/tickets/ticket.service";

type Ctx = RouteContext<{ ticketId: string }>;

/** GET /api/tickets/:id: the ticket with notes, history and follow-ups. */
export const GET = route(async (_req, { params }: Ctx) => {
  const userId = await requireUserId();
  const { ticketId } = await params;
  return ok(await tickets.getTicket(userId, ticketId));
});

/** PATCH /api/tickets/:id: change any of title, status, priority, time, duration. */
export const PATCH = route(async (req, { params }: Ctx) => {
  const userId = await requireUserId();
  const { ticketId } = await params;
  const input = await parseBody(req, updateTicketSchema);
  return ok(await tickets.updateTicket(userId, ticketId, input));
});

/** DELETE /api/tickets/:id */
export const DELETE = route(async (_req, { params }: Ctx) => {
  const userId = await requireUserId();
  const { ticketId } = await params;
  await tickets.deleteTicket(userId, ticketId);
  return noContent();
});
