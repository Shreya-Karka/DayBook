import { describe, expect, it } from "vitest";
import { checkWorkingHours, isValidTimeZone, workMinutesPerDay } from "./settings.rules";

const day = { workdayStartMin: 540, workdayEndMin: 1020, lunchStartMin: null, lunchEndMin: null };

describe("checkWorkingHours", () => {
  it("accepts a plain 9 to 5 day", () => {
    expect(checkWorkingHours(day)).toBeNull();
  });

  it("needs at least 30 minutes of workday", () => {
    expect(checkWorkingHours({ ...day, workdayEndMin: 560 })).toMatch(/30 minutes/);
    expect(checkWorkingHours({ ...day, workdayEndMin: 500 })).toMatch(/30 minutes/);
  });

  it("accepts a lunch break inside the day", () => {
    expect(checkWorkingHours({ ...day, lunchStartMin: 720, lunchEndMin: 780 })).toBeNull();
  });

  it("needs both ends of the lunch break", () => {
    expect(checkWorkingHours({ ...day, lunchStartMin: 720 })).toMatch(/both a start and an end/);
    expect(checkWorkingHours({ ...day, lunchEndMin: 780 })).toMatch(/both a start and an end/);
  });

  it("needs lunch of at least 15 minutes", () => {
    expect(checkWorkingHours({ ...day, lunchStartMin: 720, lunchEndMin: 730 })).toMatch(
      /15 minutes/,
    );
    expect(checkWorkingHours({ ...day, lunchStartMin: 780, lunchEndMin: 720 })).toMatch(
      /15 minutes/,
    );
  });

  it("keeps lunch inside the workday", () => {
    expect(checkWorkingHours({ ...day, lunchStartMin: 500, lunchEndMin: 560 })).toMatch(/inside/);
    expect(checkWorkingHours({ ...day, lunchStartMin: 1000, lunchEndMin: 1060 })).toMatch(/inside/);
  });
});

describe("workMinutesPerDay", () => {
  it("takes lunch out of the day", () => {
    expect(workMinutesPerDay(day)).toBe(480);
    expect(workMinutesPerDay({ ...day, lunchStartMin: 720, lunchEndMin: 780 })).toBe(420);
  });
});

describe("isValidTimeZone", () => {
  it("knows real zones and rejects made-up ones", () => {
    expect(isValidTimeZone("America/Chicago")).toBe(true);
    expect(isValidTimeZone("Mars/Olympus")).toBe(false);
  });
});
