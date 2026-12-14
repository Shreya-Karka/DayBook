export interface UserSettingsDto {
  workdayStartMin: number; // minutes after local midnight
  workdayEndMin: number;
  workDays: number[]; // 0 = Sunday ... 6 = Saturday
  timeZone: string;
}

export const DEFAULT_SETTINGS: UserSettingsDto = {
  workdayStartMin: 9 * 60,
  workdayEndMin: 17 * 60 + 30,
  workDays: [1, 2, 3, 4, 5],
  timeZone: "UTC",
};
