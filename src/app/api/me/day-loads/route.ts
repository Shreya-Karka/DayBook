import { requireUserId } from "@/server/auth/session";
import { ok, route } from "@/server/http/route";
import { getDayLoads } from "@/features/scheduling/scheduling.service";

/** GET /api/me/day-loads: how full each of the next 7 days is (DB-32). */
export const GET = route(async () => {
  const userId = await requireUserId();
  return ok(await getDayLoads(userId));
});
