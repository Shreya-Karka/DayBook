import type { UserSettingsDto } from "./settings.types";

type Hours = Pick<
  UserSettingsDto,
  "workdayStartMin" | "workdayEndMin" | "lunchStartMin" | "lunchEndMin"
>;

export const MIN_WORKDAY_MINUTES = 30;
export const MIN_LUNCH_MINUTES = 15;

/**
 * What can be wrong with working hours. Each one is a message under
 * "errors.hours" in messages/<lang>.json, so it shows in any language.
 */
export type HoursProblem =
  | "workdayTooShort"
  | "lunchIncomplete"
  | "lunchTooShort"
  | "lunchOutsideDay";

/**
 * Checks a full set of working hours. Returns which problem it has, or null
 * when the hours make sense. Used by the server (the source of truth) and by
 * the settings form, so both say the same thing.
 */
export function checkWorkingHours(h: Hours): HoursProblem | null {
  if (h.workdayEndMin - h.workdayStartMin < MIN_WORKDAY_MINUTES) {
    return "workdayTooShort";
  }
  const { lunchStartMin: ls, lunchEndMin: le } = h;
  if (ls === null && le === null) return null;
  if (ls === null || le === null) return "lunchIncomplete";
  if (le - ls < MIN_LUNCH_MINUTES) return "lunchTooShort";
  if (ls <= h.workdayStartMin || le >= h.workdayEndMin) {
    return "lunchOutsideDay";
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
