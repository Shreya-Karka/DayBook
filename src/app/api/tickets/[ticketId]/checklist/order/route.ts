import { requireUserId } from "@/server/auth/session";
import { ok, parseBody, route, type RouteContext } from "@/server/http/route";
import { reorderSchema } from "@/features/checklists/checklist.schemas";
import * as checklist from "@/features/checklists/checklist.service";

type Ctx = RouteContext<{ ticketId: string }>;

/** PUT /api/tickets/:id/checklist/order: save a new order (every item id, once). */
export const PUT = route(async (req, { params }: Ctx) => {
  const userId = await requireUserId();
  const { ticketId } = await params;
  const input = await parseBody(req, reorderSchema);
  return ok(await checklist.reorder(userId, ticketId, input));
});
