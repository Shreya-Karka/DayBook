import { requireUserId } from "@/server/auth/session";
import { ok, parseQuery, route, type RouteContext } from "@/server/http/route";
import { getInsights } from "@/features/insights/insights.service";
import { reviewQuerySchema } from "@/features/review/review.schemas";

type Ctx = RouteContext<{ workspaceId: string }>;

/**
 * GET /api/workspaces/:id/insights?week=YYYY-MM-DD: where that week's
 * planned time went, next to the week before (DB-226). Changes nothing.
 */
export const GET = route(async (req, { params }: Ctx) => {
  const userId = await requireUserId();
  const { workspaceId } = await params;
  const { week } = parseQuery(req, reviewQuerySchema);
  return ok(await getInsights(userId, workspaceId, week));
});
