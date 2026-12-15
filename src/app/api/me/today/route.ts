import { requireUserId } from "@/server/auth/session";
import { ok, route } from "@/server/http/route";
import { getToday } from "@/features/scheduling/scheduling.service";

/** GET /api/me/today: today's meetings and how full the week is, for the Today screen (DB-33). */
export const GET = route(async () => {
  const userId = await requireUserId();
  return ok(await getToday(userId));
});
