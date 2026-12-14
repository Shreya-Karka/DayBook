import "server-only";
import { NotFoundError, ValidationError } from "@/server/http/errors";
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
  const merged = { ...current, ...input };
  // The schema checks start/end only when both are sent; check the result too.
  if (merged.workdayEndMin - merged.workdayStartMin < 30) {
    throw new ValidationError("The workday has to end at least 30 minutes after it starts.");
  }
  if (input.timeZone && !isValidTimeZone(input.timeZone)) {
    throw new ValidationError("Unknown time zone.");
  }
  const workDays = input.workDays ? [...new Set(input.workDays)].sort() : undefined;
  return repo.saveSettings(userId, { ...input, ...(workDays ? { workDays } : {}) });
}

function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}
