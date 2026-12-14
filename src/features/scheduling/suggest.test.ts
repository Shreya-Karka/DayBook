import { describe, expect, it } from "vitest";
import { suggestSlots, type SuggestHours, type SuggestInput } from "./suggest";

// Real instants written in UTC, so these tests don't depend on the machine's
// own time zone. Chicago is UTC-6 in December and UTC-5 from mid-March.
const utc = (iso: string) => new Date(`${iso}Z`);
const CHI = "America/Chicago";

const nineToFive: SuggestHours = {
  startMin: 9 * 60,
  endMin: 17 * 60,
  days: [1, 2, 3, 4, 5],
  lunchStartMin: null,
  lunchEndMin: null,
};

const base = (over: Partial<SuggestInput> = {}): SuggestInput => ({
  now: utc("2026-12-14T14:00"), // Monday 8:00 AM in Chicago
  durationMinutes: 60,
  timeZone: CHI,
  hours: nineToFive,
  busy: [],
  ...over,
});

const starts = (input: SuggestInput) => suggestSlots(input).slots.map((s) => s.start.toISOString());

describe("suggestSlots", () => {
  it("offers three times on the next three working days, earliest first", () => {
    expect(starts(base())).toEqual([
      "2026-12-14T15:00:00.000Z", // Mon 9:00 AM Chicago
      "2026-12-15T15:00:00.000Z", // Tue
      "2026-12-16T15:00:00.000Z", // Wed
    ]);
  });

  it("works in the person's time zone, not the server's", () => {
    // Monday 8:00 AM in Sydney is Sunday 21:00 UTC.
    const out = suggestSlots(base({ now: utc("2026-12-13T21:00"), timeZone: "Australia/Sydney" }));
    expect(out.slots[0]?.start.toISOString()).toBe("2026-12-13T22:00:00.000Z"); // Mon 9:00 Sydney
    expect(out.slots[0]?.day).toBe("2026-12-14");
  });

  it("skips a busy time and starts right after it", () => {
    const out = starts(
      base({ busy: [{ start: utc("2026-12-14T15:00"), end: utc("2026-12-14T16:30") }] }),
    );
    expect(out[0]).toBe("2026-12-14T16:30:00.000Z"); // Mon 10:30 AM
  });

  it("puts a quiet day ahead of a nearly full one", () => {
    // Monday is busy from 9:00 to 4:00, leaving one free hour.
    const out = suggestSlots(
      base({ busy: [{ start: utc("2026-12-14T15:00"), end: utc("2026-12-14T22:00") }] }),
    );
    expect(out.slots.map((s) => s.day)).toEqual(["2026-12-15", "2026-12-16", "2026-12-14"]);
    expect(out.slots[2]?.dayLoad).toBe(0.88);
  });

  it("keeps the lunch break free", () => {
    const hours = { ...nineToFive, lunchStartMin: 12 * 60, lunchEndMin: 13 * 60 };
    // 3h 30m doesn't fit in the 3 hours before lunch, so it goes after.
    const out = starts(base({ hours, durationMinutes: 210, limit: 1 }));
    expect(out).toEqual(["2026-12-14T19:00:00.000Z"]); // Mon 1:00 PM
  });

  it("offers a second time on the same day when there are few days", () => {
    const hours = { ...nineToFive, days: [1], lunchStartMin: 12 * 60, lunchEndMin: 13 * 60 };
    const out = starts(base({ hours, horizonDays: 1 }));
    expect(out).toEqual(["2026-12-14T15:00:00.000Z", "2026-12-14T19:00:00.000Z"]);
  });

  it("never offers a time after the due date when there is room before it", () => {
    const out = suggestSlots(base({ dueDay: "2026-12-15" }));
    expect(out.slots.map((s) => s.day)).toEqual(["2026-12-14", "2026-12-15"]);
    expect(out.slots.every((s) => !s.afterDue)).toBe(true);
  });

  it("offers later times, marked as after the due date, when nothing fits before it", () => {
    const out = suggestSlots(
      base({
        dueDay: "2026-12-14",
        busy: [{ start: utc("2026-12-14T15:00"), end: utc("2026-12-14T23:00") }],
      }),
    );
    expect(out.slots[0]?.day).toBe("2026-12-15");
    expect(out.slots.every((s) => s.afterDue)).toBe(true);
  });

  it("skips the weekend", () => {
    // Friday 4:30 PM: only 30 minutes left, so the next time is Monday.
    const out = suggestSlots(base({ now: utc("2026-12-18T22:30"), limit: 1 }));
    expect(out.slots[0]?.day).toBe("2026-12-21");
    expect(out.slots[0]?.start.toISOString()).toBe("2026-12-21T15:00:00.000Z");
  });

  it("late in the evening, starts with the next morning (overnight)", () => {
    // Monday 8:00 PM in Chicago is already Tuesday in UTC.
    const out = suggestSlots(base({ now: utc("2026-12-15T02:00"), limit: 1 }));
    expect(out.slots[0]?.day).toBe("2026-12-15");
    expect(out.slots[0]?.start.toISOString()).toBe("2026-12-15T15:00:00.000Z");
  });

  it("rounds a start up to the next quarter hour", () => {
    // Monday 9:07 AM.
    expect(starts(base({ now: utc("2026-12-14T15:07"), limit: 1 }))).toEqual([
      "2026-12-14T15:15:00.000Z",
    ]);
  });

  it("follows the clock change in March", () => {
    // Friday 12 Mar 2027 is still winter time; Monday 15 Mar is summer time.
    const out = suggestSlots(base({ now: utc("2027-03-12T23:30"), limit: 1, durationMinutes: 60 }));
    expect(out.slots[0]?.day).toBe("2027-03-15");
    expect(out.slots[0]?.start.toISOString()).toBe("2027-03-15T14:00:00.000Z"); // 9:00 AM CDT
  });

  it("says when there is no free time at all", () => {
    const out = suggestSlots(
      base({ busy: [{ start: utc("2026-12-01T00:00"), end: utc("2027-02-01T00:00") }] }),
    );
    expect(out).toEqual({ slots: [], reason: "no_free_time" });
  });

  it("says when the work is longer than any working stretch", () => {
    expect(suggestSlots(base({ durationMinutes: 9 * 60 }))).toEqual({
      slots: [],
      reason: "too_long",
    });
  });
});
