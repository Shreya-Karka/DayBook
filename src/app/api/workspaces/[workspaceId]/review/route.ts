import { requireUserId } from "@/server/auth/session";
import { ok, parseQuery, route, type RouteContext } from "@/server/http/route";
import { reviewQuerySchema } from "@/features/review/review.schemas";
import { getWeekReview } from "@/features/review/review.service";

type Ctx = RouteContext<{ workspaceId: string }>;

/**
 * GET /api/workspaces/:id/review?week=YYYY-MM-DD: one week looked back on
 * (DB-201). `week` is the week's first day. Changes nothing.
 */
export const GET = route(async (req, { params }: Ctx) => {
  const userId = await requireUserId();
  const { workspaceId } = await params;
  const { week } = parseQuery(req, reviewQuerySchema);
  return ok(await getWeekReview(userId, workspaceId, week));
});
