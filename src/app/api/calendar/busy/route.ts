import { requireUserId } from "@/server/auth/session";
import { ok, parseQuery, route } from "@/server/http/route";
import { busyQuerySchema } from "@/features/calendar/calendar.schemas";
import * as calendar from "@/features/calendar/calendar.service";

/** GET /api/calendar/busy?from&to: busy blocks from Google Calendar, if connected. */
export const GET = route(async (req) => {
  const userId = await requireUserId();
  const query = parseQuery(req, busyQuerySchema);
  return ok(await calendar.getBusy(userId, query));
});
