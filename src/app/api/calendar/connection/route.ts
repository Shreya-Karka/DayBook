import { requireUserId } from "@/server/auth/session";
import { ok, route } from "@/server/http/route";
import * as calendar from "@/features/calendar/calendar.service";

/** DELETE /api/calendar/connection: disconnect Google Calendar (DB-39). */
export const DELETE = route(async () => {
  const userId = await requireUserId();
  return ok(await calendar.disconnect(userId));
});
