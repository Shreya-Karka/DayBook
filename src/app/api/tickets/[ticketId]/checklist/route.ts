import { requireUserId } from "@/server/auth/session";
import { ok, parseBody, route, type RouteContext } from "@/server/http/route";
import { addItemSchema } from "@/features/checklists/checklist.schemas";
import * as checklist from "@/features/checklists/checklist.service";

type Ctx = RouteContext<{ ticketId: string }>;

/** GET /api/tickets/:id/checklist: the ticket's checklist, in order. */
export const GET = route(async (_req, { params }: Ctx) => {
  const userId = await requireUserId();
  const { ticketId } = await params;
  return ok(await checklist.listItems(userId, ticketId));
});

/** POST /api/tickets/:id/checklist: add an item (at the end, unless a position is sent). */
export const POST = route(async (req, { params }: Ctx) => {
  const userId = await requireUserId();
  const { ticketId } = await params;
  const input = await parseBody(req, addItemSchema);
  return ok(await checklist.addItem(userId, ticketId, input), 201);
});
