import { requireUserId } from "@/server/auth/session";
import { ok, parseBody, route, type RouteContext } from "@/server/http/route";
import { planItemsSchema } from "@/features/scheduling/scheduling.schemas";
import * as scheduling from "@/features/scheduling/scheduling.service";

type Ctx = RouteContext<{ workspaceId: string }>;

/** POST /api/workspaces/:id/plan/undo: take back a plan in one go. */
export const POST = route(async (req, { params }: Ctx) => {
  const userId = await requireUserId();
  const { workspaceId } = await params;
  const input = await parseBody(req, planItemsSchema);
  return ok(await scheduling.undoPlan(userId, workspaceId, input));
});
