import type { UserSettingsDto } from "./settings.types";

type Hours = Pick<
  UserSettingsDto,
  "workdayStartMin" | "workdayEndMin" | "lunchStartMin" | "lunchEndMin"
>;

export const MIN_WORKDAY_MINUTES = 30;
export const MIN_LUNCH_MINUTES = 15;

/**
 * Checks a full set of working hours. Returns the problem in plain words, or
 * null when the hours make sense. Used by the server (the source of truth)
 * and by the settings form, so both say the same thing.
 */
export function checkWorkingHours(h: Hours): string | null {
  if (h.workdayEndMin - h.workdayStartMin < MIN_WORKDAY_MINUTES) {
    return "The workday has to end at least 30 minutes after it starts.";
  }
  const { lunchStartMin: ls, lunchEndMin: le } = h;
  if (ls === null && le === null) return null;
  if (ls === null || le === null) return "Give the lunch break both a start and an end.";
  if (le - ls < MIN_LUNCH_MINUTES) return "The lunch break has to be at least 15 minutes.";
  if (ls <= h.workdayStartMin || le >= h.workdayEndMin) {
    return "The lunch break has to fall inside the workday.";
  }
  return null;
}

/** Minutes of planned work in one working day, lunch taken out. */
export function workMinutesPerDay(h: Hours): number {
  const lunch =
    h.lunchStartMin !== null && h.lunchEndMin !== null ? h.lunchEndMin - h.lunchStartMin : 0;
  return Math.max(0, h.workdayEndMin - h.workdayStartMin - lunch);
}

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}
