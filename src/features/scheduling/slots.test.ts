import { describe, expect, it } from "vitest";
import {
  autoPlan,
  dayLoad,
  findSlots,
  freeIntervals,
  mergeIntervals,
  type WorkHours,
} from "./slots";

// Monday 14 Dec 2026, local time (vitest pins TZ to America/Chicago).
const at = (day: number, h: number, m = 0) => new Date(2026, 11, day, h, m);
const hours: WorkHours = { startMin: 9 * 60, endMin: 17 * 60, days: [1, 2, 3, 4, 5] };

describe("mergeIntervals", () => {
  it("merges overlapping and touching intervals and sorts them", () => {
    const merged = mergeIntervals([
      { start: at(14, 13), end: at(14, 14) },
      { start: at(14, 9), end: at(14, 10) },
      { start: at(14, 9, 30), end: at(14, 11) },
      { start: at(14, 11), end: at(14, 12) },
    ]);
    expect(merged).toEqual([
      { start: at(14, 9), end: at(14, 12) },
      { start: at(14, 13), end: at(14, 14) },
    ]);
  });
});

describe("freeIntervals", () => {
  it("returns the gaps between busy blocks inside the window", () => {
    const free = freeIntervals({ start: at(14, 9), end: at(14, 17) }, [
      { start: at(14, 10), end: at(14, 11) },
      { start: at(14, 16), end: at(14, 18) },
    ]);
    expect(free).toEqual([
      { start: at(14, 9), end: at(14, 10) },
      { start: at(14, 11), end: at(14, 16) },
    ]);
  });
});

describe("findSlots", () => {
  it("never offers time in the past and snaps to 15 minutes", () => {
    const [first] = findSlots({ from: at(14, 10, 7), durationMinutes: 30, busy: [], hours });
    expect(first?.start).toEqual(at(14, 10, 15));
  });

  it("skips meetings and gaps that are too short", () => {
    const busy = [
      { start: at(14, 9, 30), end: at(14, 12) }, // leaves a 30-minute gap at 9:00
      { start: at(14, 13), end: at(14, 17) },
    ];
    const [first] = findSlots({ from: at(14, 8), durationMinutes: 60, busy, hours });
    expect(first).toEqual({ start: at(14, 12), end: at(14, 13) });
  });

  it("skips non-working days", () => {
    const [first] = findSlots({ from: at(19, 10), durationMinutes: 60, busy: [], hours }); // Saturday
    expect(first?.start).toEqual(at(21, 9)); // Monday
  });

  it("spreads suggestions across days", () => {
    const slots = findSlots({
      from: at(14, 8),
      durationMinutes: 60,
      busy: [],
      hours,
      perDay: 1,
      limit: 3,
    });
    expect(slots.map((s) => s.start.getDate())).toEqual([14, 15, 16]);
  });

  it("returns nothing when the work is longer than any day", () => {
    expect(findSlots({ from: at(14, 8), durationMinutes: 9 * 60, busy: [], hours })).toEqual([]);
  });
});

describe("dayLoad", () => {
  it("counts busy and free minutes inside working hours only", () => {
    const load = dayLoad(at(14, 0), [{ start: at(14, 7), end: at(14, 10) }], hours);
    expect(load).toEqual({ workMinutes: 480, busyMinutes: 60, freeMinutes: 420 });
  });

  it("is empty on a day off", () => {
    expect(dayLoad(at(20, 0), [], hours).workMinutes).toBe(0);
  });
});

describe("autoPlan", () => {
  it("places items in order without overlapping each other", () => {
    const result = autoPlan(
      [
        { id: "a", durationMinutes: 120 },
        { id: "b", durationMinutes: 60 },
      ],
      { from: at(14, 9), busy: [{ start: at(14, 9), end: at(14, 10) }], hours },
    );
    expect(result.placed).toEqual([
      { id: "a", start: at(14, 10) },
      { id: "b", start: at(14, 12) },
    ]);
    expect(result.unplaced).toEqual([]);
  });

  it("reports what could not be placed", () => {
    const result = autoPlan([{ id: "huge", durationMinutes: 600 }], {
      from: at(14, 9),
      busy: [],
      hours,
    });
    expect(result.unplaced).toEqual(["huge"]);
  });
});
