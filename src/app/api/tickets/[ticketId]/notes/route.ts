import { requireUserId } from "@/server/auth/session";
import { ok, parseBody, route, type RouteContext } from "@/server/http/route";
import { addNoteSchema } from "@/features/tickets/ticket.schemas";
import * as tickets from "@/features/tickets/ticket.service";

type Ctx = RouteContext<{ ticketId: string }>;

/** POST /api/tickets/:id/notes: add a note to the ticket. */
export const POST = route(async (req, { params }: Ctx) => {
  const userId = await requireUserId();
  const { ticketId } = await params;
  const input = await parseBody(req, addNoteSchema);
  return ok(await tickets.addNote(userId, ticketId, input), 201);
});
