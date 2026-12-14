import { requireUserId } from "@/server/auth/session";
import { ok, parseBody, route } from "@/server/http/route";
import { updateSettingsSchema } from "@/features/settings/settings.schemas";
import * as settings from "@/features/settings/settings.service";

/** GET /api/me/settings: working hours and time zone. */
export const GET = route(async () => {
  const userId = await requireUserId();
  return ok(await settings.getSettings(userId));
});

/** PATCH /api/me/settings */
export const PATCH = route(async (req) => {
  const userId = await requireUserId();
  const input = await parseBody(req, updateSettingsSchema);
  return ok(await settings.updateSettings(userId, input));
});
