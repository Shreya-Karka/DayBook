import { describe, expect, it } from "vitest";
import { buildPlan, compareForPlanning, type PlanCandidate, type PlanContext } from "./plan";

const utc = (iso: string) => new Date(`${iso}Z`);

const ctx = (over: Partial<PlanContext> = {}): PlanContext => ({
  now: utc("2026-12-14T14:00"), // Monday 8:00 AM in Chicago
  timeZone: "America/Chicago",
  hours: {
    startMin: 540,
    endMin: 1020,
    days: [1, 2, 3, 4, 5],
    lunchStartMin: null,
    lunchEndMin: null,
  },
  busy: [],
  ...over,
});

let n = 0;
const item = (over: Partial<PlanCandidate> = {}): PlanCandidate => ({
  id: `t${++n}`,
  priority: "MEDIUM",
  dueDay: null,
  durationMinutes: 60,
  createdAt: utc(`2026-12-01T00:${String(n).padStart(2, "0")}`),
  ...over,
});

describe("compareForPlanning", () => {
  it("puts the most urgent first, then the soonest due, then the oldest", () => {
    const low = item({ id: "low", priority: "LOW", dueDay: "2026-12-14" });
    const urgentLater = item({ id: "urgent-later", priority: "URGENT", dueDay: "2026-12-20" });
    const urgentSoon = item({ id: "urgent-soon", priority: "URGENT", dueDay: "2026-12-15" });
    const urgentNoDue = item({ id: "urgent-no-due", priority: "URGENT" });
    const sorted = [low, urgentNoDue, urgentLater, urgentSoon].sort(compareForPlanning);
    expect(sorted.map((i) => i.id)).toEqual([
      "urgent-soon",
      "urgent-later",
      "urgent-no-due",
      "low",
    ]);
  });
});

describe("buildPlan", () => {
  it("places urgent work first and never overlaps two tickets", () => {
    const a = item({ id: "a", priority: "LOW", durationMinutes: 120 });
    const b = item({ id: "b", priority: "URGENT", durationMinutes: 120 });
    const c = item({ id: "c", priority: "HIGH", durationMinutes: 120 });
    const { placed, unplaced } = buildPlan([a, b, c], ctx());

    expect(unplaced).toEqual([]);
    expect(placed.map((p) => p.id)).toEqual(["b", "c", "a"]);
    expect(placed[0]?.start.toISOString()).toBe("2026-12-14T15:00:00.000Z"); // Mon 9 AM
    const sorted = [...placed].sort((x, y) => x.start.getTime() - y.start.getTime());
    for (let i = 1; i < sorted.length; i++) {
      expect(sorted[i]!.start.getTime()).toBeGreaterThanOrEqual(sorted[i - 1]!.end.getTime());
    }
  });

  it("works around what is already busy", () => {
    const { placed } = buildPlan(
      [item({ id: "x" })],
      ctx({ busy: [{ start: utc("2026-12-14T15:00"), end: utc("2026-12-14T17:00") }] }),
    );
    expect(placed[0]?.start.toISOString()).toBe("2026-12-14T17:00:00.000Z"); // Mon 11 AM
  });

  it("keeps work on or before its due date when there is room", () => {
    const { placed } = buildPlan(
      [item({ id: "due-tue", dueDay: "2026-12-15", durationMinutes: 240 })],
      ctx({ busy: [{ start: utc("2026-12-14T15:00"), end: utc("2026-12-14T23:00") }] }),
    );
    expect(placed[0]).toMatchObject({ afterDue: false });
    expect(placed[0]?.start.toISOString()).toBe("2026-12-15T15:00:00.000Z");
  });

  it("lists what doesn't fit, with the reason", () => {
    const tooLong = item({ id: "long", durationMinutes: 9 * 60 });
    const fits = item({ id: "fits", durationMinutes: 8 * 60 });
    const noRoom = item({ id: "no-room", durationMinutes: 8 * 60, priority: "LOW" });
    // Only two working days in the window: Monday and Tuesday.
    const { placed, unplaced } = buildPlan([tooLong, fits, noRoom], {
      ...ctx(),
      horizonDays: 2,
      busy: [{ start: utc("2026-12-15T15:00"), end: utc("2026-12-15T23:00") }],
    });
    expect(placed.map((p) => p.id)).toEqual(["fits"]);
    expect(unplaced).toEqual([
      { id: "long", reason: "too_long" },
      { id: "no-room", reason: "no_free_time" },
    ]);
  });

  it("returns an empty plan for no work", () => {
    expect(buildPlan([], ctx())).toEqual({ placed: [], unplaced: [] });
  });
});
