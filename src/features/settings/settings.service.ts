import "server-only";
import { NotFoundError, ValidationError } from "@/server/http/errors";
import { checkWorkingHours, isValidTimeZone } from "./settings.rules";
import type { UpdateSettingsInput } from "./settings.schemas";
import type { UserSettingsDto } from "./settings.types";
import * as repo from "./settings.repository";

export async function getSettings(userId: string): Promise<UserSettingsDto> {
  const s = await repo.findSettings(userId);
  if (!s) throw new NotFoundError("User");
  return s;
}

export async function updateSettings(
  userId: string,
  input: UpdateSettingsInput,
): Promise<UserSettingsDto> {
  const current = await getSettings(userId);
  const { detectedTimeZone, timeZone, workDays, ...hours } = input;

  // Check the hours as they will be after the change, not only what was sent.
  const problem = checkWorkingHours({ ...current, ...hours });
  if (problem) throw new ValidationError(problem);

  for (const tz of [timeZone, detectedTimeZone]) {
    if (tz !== undefined && !isValidTimeZone(tz)) throw new ValidationError("Unknown time zone.");
  }

  // The person's own pick always wins. The browser's zone is used only
  // until they have picked one, so a trip abroad doesn't move their day.
  const zone =
    timeZone !== undefined
      ? { timeZone, timeZoneSetByUser: true }
      : detectedTimeZone !== undefined && !current.timeZoneSetByUser
        ? { timeZone: detectedTimeZone }
        : {};

  return repo.saveSettings(userId, {
    ...hours,
    ...(workDays ? { workDays: [...new Set(workDays)].sort((a, b) => a - b) } : {}),
    ...zone,
  });
}
