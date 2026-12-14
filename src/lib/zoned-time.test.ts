import { describe, expect, it } from "vitest";
import { addDayKey, dayInZone, weekdayOfDayKey, zonedTime } from "./zoned-time";

describe("zonedTime", () => {
  it("turns a wall-clock time in a zone into the right instant", () => {
    expect(zonedTime("2026-12-14", 9 * 60, "America/Chicago").toISOString()).toBe(
      "2026-12-14T15:00:00.000Z",
    );
    expect(zonedTime("2026-12-14", 9 * 60, "Australia/Sydney").toISOString()).toBe(
      "2026-12-13T22:00:00.000Z",
    );
    expect(zonedTime("2026-12-14", 9 * 60 + 30, "Asia/Kolkata").toISOString()).toBe(
      "2026-12-14T04:00:00.000Z",
    );
  });

  it("follows daylight saving changes", () => {
    expect(zonedTime("2027-03-15", 9 * 60, "America/Chicago").toISOString()).toBe(
      "2027-03-15T14:00:00.000Z",
    );
    // 2:30 AM doesn't exist on 14 Mar 2027 in Chicago; it lands after the jump.
    expect(zonedTime("2027-03-14", 150, "America/Chicago").toISOString()).toBe(
      "2027-03-14T08:30:00.000Z",
    );
  });

  it("falls back to UTC for an unknown zone", () => {
    expect(zonedTime("2026-12-14", 60, "Not/AZone").toISOString()).toBe("2026-12-14T01:00:00.000Z");
  });
});

describe("day keys", () => {
  it("adds days across month and year ends", () => {
    expect(addDayKey("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDayKey("2027-03-01", -1)).toBe("2027-02-28");
  });

  it("knows the weekday of a day", () => {
    expect(weekdayOfDayKey("2026-12-14")).toBe(1); // Monday
    expect(weekdayOfDayKey("2026-12-20")).toBe(0); // Sunday
  });

  it("reads the day an instant falls on in a zone", () => {
    expect(dayInZone(new Date("2026-12-15T02:00:00Z"), "America/Chicago")).toBe("2026-12-14");
  });
});
