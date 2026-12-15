import { requireUserId } from "@/server/auth/session";
import { ok, route } from "@/server/http/route";
import * as calendar from "@/features/calendar/calendar.service";

/** GET /api/calendar/status: is Google Calendar connected (DB-39)? */
export const GET = route(async () => {
  const userId = await requireUserId();
  return ok(await calendar.getConnection(userId));
});
