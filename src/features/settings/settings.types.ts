import type { Locale } from "@/i18n/config";
import type { Clock, WeekStart } from "@/i18n/formats";

export interface UserSettingsDto {
  workdayStartMin: number; // minutes after local midnight
  workdayEndMin: number;
  workDays: number[]; // 0 = Sunday ... 6 = Saturday
  /** Optional lunch break. Both are set, or both are null. */
  lunchStartMin: number | null;
  lunchEndMin: number | null;
  timeZone: string;
  /** False until the person picks a time zone; until then the app follows the browser. */
  timeZoneSetByUser: boolean;
  /** The language picked in Settings, or null to follow the browser. */
  locale: Locale | null;
  /** "12" or "24" hour clock, or null to follow the region (DB-162). */
  clock: Clock | null;
  /** First day of the week, 0 = Sunday or 1 = Monday, or null to follow the region. */
  weekStart: WeekStart | null;
}

export const DEFAULT_SETTINGS: UserSettingsDto = {
  workdayStartMin: 9 * 60,
  workdayEndMin: 17 * 60,
  workDays: [1, 2, 3, 4, 5],
  lunchStartMin: null,
  lunchEndMin: null,
  timeZone: "UTC",
  timeZoneSetByUser: false,
  locale: null,
  clock: null,
  weekStart: null,
};

export const settingsKey = "/api/me/settings";
