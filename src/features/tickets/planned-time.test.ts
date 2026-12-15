import { describe, expect, it } from "vitest";
import { DEFAULT_PLAN_TIME, fromPlannedParts, toPlannedParts } from "./planned-time";

const CHICAGO = "America/Chicago";
const TOKYO = "Asia/Tokyo";

describe("planned time field (DB-217)", () => {
  it("reads a day and a time on the person's own clock", () => {
    // 15:30 UTC is 9:30 AM in Chicago in December.
    expect(fromPlannedParts({ day: "2026-12-16", time: "09:30" }, CHICAGO)).toBe(
      "2026-12-16T15:30:00.000Z",
    );
    expect(fromPlannedParts({ day: "2026-12-16", time: "09:30" }, TOKYO)).toBe(
      "2026-12-16T00:30:00.000Z",
    );
  });

  it("shows a planned instant back in the same two boxes", () => {
    expect(toPlannedParts("2026-12-16T15:30:00.000Z", CHICAGO)).toEqual({
      day: "2026-12-16",
      time: "09:30",
    });
    // Late evening in Chicago is already the next day in UTC.
    expect(toPlannedParts("2026-12-17T04:15:00.000Z", CHICAGO)).toEqual({
      day: "2026-12-16",
      time: "22:15",
    });
  });

  it("goes round the loop unchanged", () => {
    const iso = fromPlannedParts({ day: "2027-03-14", time: "14:45" }, CHICAGO)!;
    expect(toPlannedParts(iso, CHICAGO)).toEqual({ day: "2027-03-14", time: "14:45" });
  });

  it("shows empty boxes when there is no time", () => {
    expect(toPlannedParts(null, CHICAGO)).toEqual({ day: "", time: "" });
    expect(toPlannedParts("not a date", CHICAGO)).toEqual({ day: "", time: "" });
  });

  it("uses the default time when only a day is picked", () => {
    expect(fromPlannedParts({ day: "2026-12-16", time: "" }, CHICAGO)).toBe(
      fromPlannedParts({ day: "2026-12-16", time: DEFAULT_PLAN_TIME }, CHICAGO),
    );
  });

  it("refuses a missing or impossible day and a broken time", () => {
    expect(fromPlannedParts({ day: "", time: "09:00" }, CHICAGO)).toBeNull();
    expect(fromPlannedParts({ day: "2026-02-30", time: "09:00" }, CHICAGO)).toBeNull();
    expect(fromPlannedParts({ day: "2026-12-16", time: "25:00" }, CHICAGO)).toBeNull();
  });
});
