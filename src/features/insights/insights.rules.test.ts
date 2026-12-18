import { describe, expect, it } from "vitest";
import { zonedTime } from "@/lib/zoned-time";
import { buildReview, type ReviewRow } from "@/features/review/review.rules";
import { buildWeekInsights, percentChange } from "./insights.rules";

const ZONE = "America/Chicago";
const WEEK = "2026-12-07"; // a Monday
const from = zonedTime(WEEK, 0, ZONE);
const to = zonedTime("2026-12-14", 0, ZONE);
const at = (day: string, min: number) => zonedTime(day, min, ZONE).toISOString();

let n = 0;
function row(over: Partial<ReviewRow>): ReviewRow {
  n += 1;
  return {
    id: `t${n}`,
    key: `DB-${n}`,
    title: `Ticket ${n}`,
    priority: "MEDIUM",
    status: "TODO",
    dueDate: null,
    scheduledStart: null,
    completedAt: null,
    durationMinutes: 60,
    ...over,
  };
}

const insights = (rows: ReviewRow[], moves = new Map<string, number>()) =>
  buildWeekInsights({ week: WEEK, rows, moves, from, to });

describe("insights rules (DB-226)", () => {
  it("adds up planned minutes and the part of them that is done", () => {
    const done = row({
      status: "DONE",
      scheduledStart: at("2026-12-08", 540),
      durationMinutes: 90,
    });
    const open = row({ scheduledStart: at("2026-12-09", 600), durationMinutes: 30 });
    const nextWeek = row({ scheduledStart: at("2026-12-14", 600) });
    const unplanned = row({ status: "DONE", completedAt: at("2026-12-08", 600) });
    const r = insights([done, open, nextWeek, unplanned]);
    expect(r.plannedMinutes).toBe(120);
    expect(r.doneMinutes).toBe(90);
    expect(r.lastDay).toBe("2026-12-13");
  });

  it("plans the same hours as the weekly review, so the screens agree", () => {
    const rows = [
      row({ scheduledStart: at("2026-12-07", 0), durationMinutes: 45 }),
      row({ scheduledStart: at("2026-12-13", 23 * 60 + 30), durationMinutes: 30 }),
      row({ scheduledStart: at("2026-12-06", 23 * 60 + 59) }),
    ];
    const review = buildReview({
      week: WEEK,
      timeZone: ZONE,
      now: new Date(at("2026-12-15", 600)),
      rows,
      moves: new Map(),
      meetings: [],
      from,
      to,
    });
    expect(insights(rows).plannedMinutes).toBe(review.plannedMinutes);
    expect(review.plannedMinutes).toBe(75);
  });

  it("splits planned time by urgency, most urgent first, leaving out empty ones", () => {
    const r = insights([
      row({ priority: "LOW", scheduledStart: at("2026-12-08", 540), durationMinutes: 30 }),
      row({ priority: "URGENT", scheduledStart: at("2026-12-08", 600), durationMinutes: 120 }),
      row({ priority: "URGENT", scheduledStart: at("2026-12-09", 600), durationMinutes: 60 }),
    ]);
    expect(r.byPriority).toEqual([
      { priority: "URGENT", minutes: 180 },
      { priority: "LOW", minutes: 30 },
    ]);
  });

  it("counts tickets moved twice or more and lists the most moved first", () => {
    const once = row({});
    const twice = row({ priority: "LOW" });
    const thrice = row({});
    const twiceUrgent = row({ priority: "URGENT" });
    const r = insights(
      [once, twice, thrice, twiceUrgent],
      new Map([
        [once.id, 1],
        [twice.id, 2],
        [thrice.id, 3],
        [twiceUrgent.id, 2],
      ]),
    );
    expect(r.movedTwiceOrMore).toBe(3);
    expect(r.mostMoved.map((t) => [t.id, t.moves])).toEqual([
      [thrice.id, 3],
      [twiceUrgent.id, 2],
      [twice.id, 2],
    ]);
    expect(r.mostMoved[0]).not.toHaveProperty("durationMinutes");
  });

  it("shows at most five of the most moved tickets but counts them all", () => {
    const rows = Array.from({ length: 7 }, () => row({}));
    const r = insights(rows, new Map(rows.map((t) => [t.id, 2])));
    expect(r.movedTwiceOrMore).toBe(7);
    expect(r.mostMoved).toHaveLength(5);
  });

  it("gives an empty week zeros and no split", () => {
    expect(insights([])).toMatchObject({
      plannedMinutes: 0,
      doneMinutes: 0,
      byPriority: [],
      movedTwiceOrMore: 0,
      mostMoved: [],
    });
  });

  it("compares with last week as a whole percentage, or not at all when it was empty", () => {
    expect(percentChange(90, 60)).toBe(50);
    expect(percentChange(30, 60)).toBe(-50);
    expect(percentChange(60, 60)).toBe(0);
    expect(percentChange(20, 30)).toBe(-33);
    expect(percentChange(60, 0)).toBeNull();
  });
});
