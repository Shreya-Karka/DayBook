import { requireUserId } from "@/server/auth/session";
import { ok, route, type RouteContext } from "@/server/http/route";
import * as tickets from "@/features/tickets/ticket.service";

type Ctx = RouteContext<{ ticketId: string }>;

/** POST /api/tickets/:id/restore: undo a delete (within a day). */
export const POST = route(async (_req, { params }: Ctx) => {
  const userId = await requireUserId();
  const { ticketId } = await params;
  return ok(await tickets.restoreTicket(userId, ticketId));
});
