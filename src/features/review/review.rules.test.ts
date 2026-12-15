import { describe, expect, it } from "vitest";
import { zonedTime } from "@/lib/zoned-time";
import {
  buildReview,
  countLaterMoves,
  meetingMinutes,
  summaryText,
  type ReviewRow,
} from "./review.rules";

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

const review = (
  rows: ReviewRow[],
  moves = new Map<string, number>(),
  now = new Date(at("2026-12-15", 600)),
) => buildReview({ week: WEEK, timeZone: ZONE, now, rows, moves, meetings: [], from, to });

describe("weekly review rules (DB-201)", () => {
  it("counts work finished inside the week, in the person's time zone", () => {
    const sundayNight = row({ status: "DONE", completedAt: at("2026-12-13", 23 * 60 + 30) });
    const nextMonday = row({ status: "DONE", completedAt: at("2026-12-14", 10) });
    const lastSunday = row({ status: "DONE", completedAt: at("2026-12-06", 23 * 60) });
    expect(review([sundayNight, nextMonday, lastSunday]).finished.map((t) => t.id)).toEqual([
      sundayNight.id,
    ]);
  });

  it("lists moved work, most moved first", () => {
    const a = row({});
    const b = row({ priority: "URGENT" });
    const r = review(
      [a, b],
      new Map([
        [a.id, 1],
        [b.id, 3],
      ]),
    );
    expect(r.moved.map((t) => [t.id, t.moves])).toEqual([
      [b.id, 3],
      [a.id, 1],
    ]);
  });

  it("counts only moves to a later day", () => {
    const ev = (fromValue: string, toValue: string) => ({ ticketId: "a", fromValue, toValue });
    const counts = countLaterMoves(
      [
        ev(at("2026-12-08", 540), at("2026-12-09", 540)), // a day later
        ev(at("2026-12-09", 540), at("2026-12-09", 900)), // same day
        ev(at("2026-12-09", 900), at("2026-12-08", 540)), // earlier
        // 11 PM to 1 AM next day in Chicago (same day in UTC terms is irrelevant).
        ev(at("2026-12-08", 23 * 60), at("2026-12-09", 60)),
      ],
      ZONE,
    );
    expect(counts.get("a")).toBe(2);
  });

  it("keeps open work that was planned or due in the week, overdue first", () => {
    const planned = row({ scheduledStart: at("2026-12-09", 540) });
    const dueLate = row({ dueDate: "2026-12-10", priority: "LOW" });
    const dueNextWeek = row({ dueDate: "2026-12-20" });
    const doneDue = row({
      dueDate: "2026-12-08",
      status: "DONE",
      completedAt: at("2026-12-08", 600),
    });
    const r = review([planned, dueLate, dueNextWeek, doneDue]);
    expect(r.open.map((t) => [t.id, t.overdue, t.missed])).toEqual([
      [dueLate.id, true, false],
      [planned.id, false, true],
    ]);
  });

  it("adds planned hours and meetings, counting overlaps once", () => {
    const r = review([
      row({ scheduledStart: at("2026-12-08", 540), durationMinutes: 90 }),
      row({ scheduledStart: at("2026-12-15", 540), durationMinutes: 30 }),
    ]);
    expect(r.plannedMinutes).toBe(90);
    const m = (day: string, a: number, b: number) => ({
      start: new Date(at(day, a)),
      end: new Date(at(day, b)),
    });
    expect(meetingMinutes([m("2026-12-08", 600, 660), m("2026-12-08", 630, 690)], from, to)).toBe(
      90,
    );
  });

  it("writes a plain summary and says so when the week was empty", () => {
    const words = {
      heading: "Week of Dec 7",
      finished: "Finished",
      moved: "Moved",
      open: "Still open",
      nothing: "Nothing happened.",
      movedTimes: (c: number) => `moved ${c}x`,
      overdue: "overdue",
      hours: "Planned 1h, meetings 0m",
    };
    const done = row({ status: "DONE", key: "DB-1", title: "Ship it" });
    const late = { ...row({ key: "DB-2", title: "Fix bug" }), overdue: true, missed: false };
    expect(
      summaryText({ finished: [done], moved: [{ ...done, moves: 2 }], open: [late] }, words),
    ).toBe(
      [
        "Week of Dec 7",
        "",
        "Finished (1)",
        "- DB-1 Ship it",
        "",
        "Moved (1)",
        "- DB-1 Ship it (moved 2x)",
        "",
        "Still open (1)",
        "- DB-2 Fix bug (overdue)",
        "",
        "Planned 1h, meetings 0m",
      ].join("\n"),
    );
    expect(summaryText({ finished: [], moved: [], open: [] }, words)).toBe(
      "Week of Dec 7\n\nNothing happened.\n\nPlanned 1h, meetings 0m",
    );
  });
});
