import { requireUserId } from "@/server/auth/session";
import { ok, parseBody, parseQuery, route, type RouteContext } from "@/server/http/route";
import { createTicketSchema, listTicketsQuerySchema } from "@/features/tickets/ticket.schemas";
import * as tickets from "@/features/tickets/ticket.service";

type Ctx = RouteContext<{ workspaceId: string }>;

/** GET /api/workspaces/:id/tickets?scope=active | ?scope=range&from&to */
export const GET = route(async (req, { params }: Ctx) => {
  const userId = await requireUserId();
  const { workspaceId } = await params;
  const query = parseQuery(req, listTicketsQuerySchema);
  return ok(await tickets.listTickets(userId, workspaceId, query));
});

/** POST /api/workspaces/:id/tickets: create a ticket. */
export const POST = route(async (req, { params }: Ctx) => {
  const userId = await requireUserId();
  const { workspaceId } = await params;
  const input = await parseBody(req, createTicketSchema);
  return ok(await tickets.createTicket(userId, workspaceId, input), 201);
});
