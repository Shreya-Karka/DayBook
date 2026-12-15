import { requireUserId } from "@/server/auth/session";
import { ok, route, type RouteContext } from "@/server/http/route";
import * as checklist from "@/features/checklists/checklist.service";

type Ctx = RouteContext<{ itemId: string }>;

/** POST /api/checklist-items/:id/follow-up: turn the item into a follow-up ticket. */
export const POST = route(async (_req, { params }: Ctx) => {
  const userId = await requireUserId();
  const { itemId } = await params;
  return ok(await checklist.itemToFollowUp(userId, itemId), 201);
});
