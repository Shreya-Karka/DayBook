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
}

export const DEFAULT_SETTINGS: UserSettingsDto = {
  workdayStartMin: 9 * 60,
  workdayEndMin: 17 * 60,
  workDays: [1, 2, 3, 4, 5],
  lunchStartMin: null,
  lunchEndMin: null,
  timeZone: "UTC",
  timeZoneSetByUser: false,
};

export const settingsKey = "/api/me/settings";
