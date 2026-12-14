import { describe, expect, it } from "vitest";
import { dayLoads, workMinutes } from "./day-load";
import type { SuggestHours } from "./suggest";

const utc = (iso: string) => new Date(`${iso}Z`);
const CHI = "America/Chicago"; // UTC-6 in December

const hours: SuggestHours = {
  startMin: 9 * 60,
  endMin: 17 * 60,
  days: [1, 2, 3, 4, 5],
  lunchStartMin: 12 * 60,
  lunchEndMin: 13 * 60,
};
const now = utc("2026-12-14T16:00"); // Monday 10 AM in Chicago
const block = (startUtc: string, endUtc: string) => ({ start: utc(startUtc), end: utc(endUtc) });

describe("dayLoads", () => {
  it("gives seven days from today, with lunch taken off the working day", () => {
    const out = dayLoads({ now, timeZone: CHI, hours, busy: [], days: 7 });
    expect(out.map((d) => d.day)).toEqual([
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
      "2026-12-18",
      "2026-12-19",
      "2026-12-20",
    ]);
    expect(workMinutes(hours)).toBe(420);
    expect(out[0]).toEqual({
      day: "2026-12-14",
      plannedMinutes: 0,
      capacityMinutes: 420,
      overMinutes: 0,
      workDay: true,
    });
    expect(out[5]).toMatchObject({ workDay: false, capacityMinutes: 0 }); // Saturday
  });

  it("counts how far planned work goes past the working day", () => {
    // Thursday 8 AM to 4 PM and 5 PM to 7 PM Chicago: 10 hours against 7.
    const busy = [
      block("2026-12-17T14:00", "2026-12-17T22:00"),
      block("2026-12-17T23:00", "2026-12-18T01:00"),
    ];
    const thu = dayLoads({ now, timeZone: CHI, hours, busy, days: 7 })[3];
    expect(thu).toMatchObject({ plannedMinutes: 600, capacityMinutes: 420, overMinutes: 180 });
  });

  it("counts overlapping meetings and tickets once", () => {
    const busy = [
      block("2026-12-15T15:00", "2026-12-15T17:00"),
      block("2026-12-15T16:00", "2026-12-15T18:00"),
    ];
    expect(dayLoads({ now, timeZone: CHI, hours, busy, days: 2 })[1]?.plannedMinutes).toBe(180);
  });

  it("splits work that runs past midnight between the two days", () => {
    // Tuesday 11 PM to Wednesday 1 AM in Chicago.
    const busy = [block("2026-12-16T05:00", "2026-12-16T07:00")];
    const out = dayLoads({ now, timeZone: CHI, hours, busy, days: 3 });
    expect(out[1]?.plannedMinutes).toBe(60);
    expect(out[2]?.plannedMinutes).toBe(60);
  });

  it("uses the person's days, not the server's", () => {
    // Saturday 10 AM to noon in Sydney is Friday evening in UTC.
    const busy = [block("2026-12-18T23:00", "2026-12-19T01:00")];
    const sydneyNow = utc("2026-12-13T23:00"); // Monday 10 AM in Sydney
    const out = dayLoads({ now: sydneyNow, timeZone: "Australia/Sydney", hours, busy, days: 7 });
    expect(out[5]).toMatchObject({ day: "2026-12-19", workDay: false, plannedMinutes: 120 });
  });
});
