import "server-only";
import { isLocale } from "@/i18n/config";
import { isClock, isWeekStart } from "@/i18n/formats";
import { NotFoundError, ValidationError } from "@/server/http/errors";
import { checkWorkingHours, isValidTimeZone } from "./settings.rules";
import type { UpdateSettingsInput } from "./settings.schemas";
import type { UserSettingsDto } from "./settings.types";
import * as repo from "./settings.repository";

export async function getSettings(userId: string): Promise<UserSettingsDto> {
  const s = await repo.findSettings(userId);
  if (!s) throw new NotFoundError("user");
  return toDto(s);
}

/** A language, clock or week start the app doesn't know reads as "follow the browser". */
function toDto(s: NonNullable<Awaited<ReturnType<typeof repo.findSettings>>>): UserSettingsDto {
  return {
    ...s,
    locale: isLocale(s.locale) ? s.locale : null,
    clock: isClock(s.clock) ? s.clock : null,
    weekStart: isWeekStart(s.weekStart) ? s.weekStart : null,
  };
}

export async function updateSettings(
  userId: string,
  input: UpdateSettingsInput,
): Promise<UserSettingsDto> {
  const current = await getSettings(userId);
  const { detectedTimeZone, timeZone, workDays, ...hours } = input;

  // Check the hours as they will be after the change, not only what was sent.
  const problem = checkWorkingHours({ ...current, ...hours });
  if (problem) throw new ValidationError(`hours.${problem}`);

  for (const tz of [timeZone, detectedTimeZone]) {
    if (tz !== undefined && !isValidTimeZone(tz)) throw new ValidationError("unknownTimeZone");
  }

  // The person's own pick always wins. The browser's zone is used only
  // until they have picked one, so a trip abroad doesn't move their day.
  const zone =
    timeZone !== undefined
      ? { timeZone, timeZoneSetByUser: true }
      : detectedTimeZone !== undefined && !current.timeZoneSetByUser
        ? { timeZone: detectedTimeZone }
        : {};

  return toDto(
    await repo.saveSettings(userId, {
      ...hours,
      ...(workDays ? { workDays: [...new Set(workDays)].sort((a, b) => a - b) } : {}),
      ...zone,
    }),
  );
}
