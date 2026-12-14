import { requireUserId } from "@/server/auth/session";
import { ok, route, type RouteContext } from "@/server/http/route";
import { suggestForTicket } from "@/features/scheduling/scheduling.service";

type Ctx = RouteContext<{ ticketId: string }>;

/** GET /api/tickets/:id/suggestions: the 3 best free times for this ticket. */
export const GET = route(async (_req, { params }: Ctx) => {
  const userId = await requireUserId();
  const { ticketId } = await params;
  return ok(await suggestForTicket(userId, ticketId));
});
