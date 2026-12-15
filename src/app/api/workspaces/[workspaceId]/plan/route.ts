import { requireUserId } from "@/server/auth/session";
import { ok, parseBody, route, type RouteContext } from "@/server/http/route";
import { planItemsSchema } from "@/features/scheduling/scheduling.schemas";
import * as scheduling from "@/features/scheduling/scheduling.service";

type Ctx = RouteContext<{ workspaceId: string }>;

/**
 * GET /api/workspaces/:id/plan: where unplanned work would go this week.
 * With ?missed=1, also work planned on an earlier day and not done (DB-201).
 * Changes nothing.
 */
export const GET = route(async (req, { params }: Ctx) => {
  const userId = await requireUserId();
  const { workspaceId } = await params;
  const missed = new URL(req.url).searchParams.get("missed") === "1";
  return ok(await scheduling.previewPlan(userId, workspaceId, new Date(), { missed }));
});

/** POST /api/workspaces/:id/plan: save the plan the person accepted. */
export const POST = route(async (req, { params }: Ctx) => {
  const userId = await requireUserId();
  const { workspaceId } = await params;
  const input = await parseBody(req, planItemsSchema);
  return ok(await scheduling.applyPlan(userId, workspaceId, input));
});
