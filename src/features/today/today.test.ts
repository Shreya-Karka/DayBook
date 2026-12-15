import { describe, expect, it } from "vitest";
import type { DayLoadDto } from "@/features/scheduling/scheduling.types";
import type { TicketDto } from "@/features/tickets/ticket.types";
import {
  dayBounds,
  greeting,
  isHappeningNow,
  loadPercent,
  mostOpenDay,
  needsADecision,
  needsATime,
  progress,
  todayRows,
  weekdayWord,
} from "./today";
import { tEn } from "@/i18n/test-utils";

const CHICAGO = "America/Chicago";
const TOKYO = "Asia/Tokyo";
// Monday 4 Jan 2027, 8:00 AM in Chicago (2:00 PM UTC, 11 PM in Tokyo).
const NOW = new Date("2027-01-04T14:00:00Z");
const DAY = "2027-01-04";

let n = 0;
function ticket(over: Partial<TicketDto> = {}): TicketDto {
  n += 1;
  return {
    id: `t${n}`,
    key: `WRK-${n}`,
    number: n,
    workspaceId: "w1",
    title: `Ticket ${n}`,
    description: "",
    status: "TODO",
    priority: "MEDIUM",
    scheduledStart: null,
    durationMinutes: 60,
    dueDate: null,
    rescheduleCount: 0,
    completedAt: null,
    parentId: null,
    repeat: null,
    noteCount: 0,
    followUpCount: 0,
    followUpDoneCount: 0,
    checklistTotal: 0,
    checklistDone: 0,
    createdAt: "2027-01-01T10:00:00.000Z",
    updatedAt: "2027-01-01T10:00:00.000Z",
    ...over,
  };
}

function load(over: Partial<DayLoadDto> & { day: string }): DayLoadDto {
  return { plannedMinutes: 0, capacityMinutes: 480, overMinutes: 0, workDay: true, ...over };
}

describe("dayBounds", () => {
  it("is midnight to midnight in the person's time zone", () => {
    const { start, end } = dayBounds(DAY, CHICAGO);
    expect(start.toISOString()).toBe("2027-01-04T06:00:00.000Z");
    expect(end.toISOString()).toBe("2027-01-05T06:00:00.000Z");
  });

  it("is 23 hours long on the spring daylight-saving day", () => {
    const { start, end } = dayBounds("2027-03-14", CHICAGO);
    expect((end.getTime() - start.getTime()) / 3_600_000).toBe(23);
  });
});

describe("todayRows", () => {
  it("lists today's planned tickets and meetings, earliest first", () => {
    const late = ticket({ title: "Afternoon", scheduledStart: "2027-01-04T20:00:00Z" });
    const early = ticket({ title: "Morning", scheduledStart: "2027-01-04T15:00:00Z" });
    const meeting = { start: "2027-01-04T17:00:00Z", end: "2027-01-04T18:00:00Z" };
    const rows = todayRows([late, early], [meeting], DAY, CHICAGO);
    expect(rows.map((r) => (r.kind === "ticket" ? r.ticket.title : "meeting"))).toEqual([
      "Morning",
      "meeting",
      "Afternoon",
    ]);
    expect(rows[0]).toMatchObject({
      start: "2027-01-04T15:00:00Z",
      end: "2027-01-04T16:00:00.000Z",
    });
  });

  it("uses the person's day, not UTC: 11 PM Chicago is still today", () => {
    const lateNight = ticket({ scheduledStart: "2027-01-05T05:00:00Z" }); // 11 PM Jan 4 in Chicago
    const tomorrow = ticket({ scheduledStart: "2027-01-05T06:00:00Z" }); // midnight Jan 5
    const yesterday = ticket({ scheduledStart: "2027-01-04T04:00:00Z" }); // 10 PM Jan 3, 1h
    const rows = todayRows([lateNight, tomorrow, yesterday], [], DAY, CHICAGO);
    expect(rows.map((r) => r.kind === "ticket" && r.ticket.id)).toEqual([lateNight.id]);
  });

  it("follows the time zone it is given", () => {
    // 9 AM Jan 5 in Tokyo is 6 PM Jan 4 in Chicago.
    const t = ticket({ scheduledStart: "2027-01-05T00:00:00Z" });
    expect(todayRows([t], [], DAY, CHICAGO)).toHaveLength(1);
    expect(todayRows([t], [], DAY, TOKYO)).toHaveLength(0);
    expect(todayRows([t], [], "2027-01-05", TOKYO)).toHaveLength(1);
  });

  it("counts work that started last night and runs past midnight", () => {
    // 11 PM Jan 3 to 1 AM Jan 4 in Chicago.
    const overnight = ticket({ scheduledStart: "2027-01-04T05:00:00Z", durationMinutes: 120 });
    expect(todayRows([overnight], [], DAY, CHICAGO)).toHaveLength(1);
  });

  it("leaves out work that ends exactly at midnight before today", () => {
    const endsAtMidnight = ticket({ scheduledStart: "2027-01-04T05:00:00Z", durationMinutes: 60 });
    expect(todayRows([endsAtMidnight], [], DAY, CHICAGO)).toHaveLength(0);
  });

  it("keeps done tickets on the timeline and leaves unplanned ones off", () => {
    const done = ticket({ status: "DONE", scheduledStart: "2027-01-04T15:00:00Z" });
    const unplanned = ticket({ priority: "URGENT" });
    const rows = todayRows([done, unplanned], [], DAY, CHICAGO);
    expect(rows).toHaveLength(1);
    expect(progress(rows)).toEqual({ planned: 1, done: 1 });
  });

  it("leaves out meetings on other days and puts a meeting first at the same minute", () => {
    const t = ticket({ scheduledStart: "2027-01-04T15:00:00Z" });
    const same = { start: "2027-01-04T15:00:00Z", end: "2027-01-04T15:30:00Z" };
    const otherDay = { start: "2027-01-05T15:00:00Z", end: "2027-01-05T16:00:00Z" };
    const rows = todayRows([t], [same, otherDay], DAY, CHICAGO);
    expect(rows.map((r) => r.kind)).toEqual(["meeting", "ticket"]);
  });

  it("is empty on a clear day", () => {
    expect(todayRows([], [], DAY, CHICAGO)).toEqual([]);
    expect(progress([])).toEqual({ planned: 0, done: 0 });
  });
});

describe("isHappeningNow", () => {
  const t = ticket({ scheduledStart: "2027-01-04T13:30:00Z" }); // 7:30 to 8:30 AM
  const [row] = todayRows([t], [], DAY, CHICAGO);

  it("is true while the planned time runs", () => {
    expect(isHappeningNow(row!, NOW)).toBe(true);
  });
  it("is false before, after, and once done", () => {
    expect(isHappeningNow(row!, new Date("2027-01-04T13:00:00Z"))).toBe(false);
    expect(isHappeningNow(row!, new Date("2027-01-04T14:30:00Z"))).toBe(false);
    const [doneRow] = todayRows([{ ...t, status: "DONE" }], [], DAY, CHICAGO);
    expect(isHappeningNow(doneRow!, NOW)).toBe(false);
  });
});

describe("needsATime", () => {
  it("lists open urgent and high work with no time, most urgent first", () => {
    const high = ticket({ priority: "HIGH" });
    const urgent = ticket({ priority: "URGENT" });
    const medium = ticket({ priority: "MEDIUM" });
    const planned = ticket({ priority: "URGENT", scheduledStart: "2027-01-04T15:00:00Z" });
    const done = ticket({ priority: "URGENT", status: "DONE" });
    expect(needsATime([high, medium, planned, done, urgent]).map((t) => t.id)).toEqual([
      urgent.id,
      high.id,
    ]);
  });

  it("puts the older ticket first among equals", () => {
    const newer = ticket({ priority: "HIGH", createdAt: "2027-01-03T00:00:00Z" });
    const older = ticket({ priority: "HIGH", createdAt: "2027-01-02T00:00:00Z" });
    expect(needsATime([newer, older]).map((t) => t.id)).toEqual([older.id, newer.id]);
  });
});

describe("needsADecision", () => {
  it("lists late work and work that keeps moving, each once", () => {
    const late = ticket({ dueDate: "2027-01-01" });
    const lateAndMoved = ticket({ dueDate: "2027-01-02", rescheduleCount: 5 });
    const moved = ticket({ rescheduleCount: 3 });
    const movedMore = ticket({ rescheduleCount: 6 });
    const movedTwice = ticket({ rescheduleCount: 2 });
    const doneMoved = ticket({ rescheduleCount: 4, status: "DONE" });
    const out = needsADecision([late, lateAndMoved, moved, movedMore, movedTwice, doneMoved], NOW);
    expect(out.overdue.map((t) => t.id)).toEqual([late.id, lateAndMoved.id]);
    expect(out.movedOften.map((t) => t.id)).toEqual([movedMore.id, moved.id]);
  });

  it("is empty when nothing is late", () => {
    expect(needsADecision([ticket()], NOW)).toEqual({ overdue: [], movedOften: [] });
  });
});

describe("greeting", () => {
  it("follows the clock in the person's time zone", () => {
    expect(greeting(NOW, CHICAGO, tEn)).toBe("Good morning"); // 8 AM
    expect(greeting(NOW, "Europe/London", tEn)).toBe("Good afternoon"); // 2 PM
    expect(greeting(NOW, TOKYO, tEn)).toBe("Good evening"); // 11 PM
  });
  it("uses the first name only", () => {
    expect(greeting(NOW, CHICAGO, tEn, "Shreya Karka")).toBe("Good morning, Shreya");
    expect(greeting(NOW, CHICAGO, tEn, "  ")).toBe("Good morning");
    expect(greeting(NOW, CHICAGO, tEn, null)).toBe("Good morning");
  });
  it("turns to afternoon at noon and evening at 5 PM", () => {
    expect(greeting(new Date("2027-01-04T18:00:00Z"), CHICAGO, tEn)).toBe("Good afternoon");
    expect(greeting(new Date("2027-01-04T23:00:00Z"), CHICAGO, tEn)).toBe("Good evening");
  });
});

describe("loadPercent", () => {
  it("is planned time as a share of the working day", () => {
    expect(loadPercent(load({ day: DAY, plannedMinutes: 240 }))).toBe(50);
  });
  it("caps at 100 when the day is over-full", () => {
    expect(loadPercent(load({ day: DAY, plannedMinutes: 600, overMinutes: 120 }))).toBe(100);
  });
  it("is null on a day off", () => {
    expect(loadPercent(load({ day: DAY, capacityMinutes: 0, workDay: false }))).toBeNull();
  });
});

describe("mostOpenDay", () => {
  it("picks the working day with the most free time", () => {
    const week = [
      load({ day: "2027-01-04", plannedMinutes: 300 }),
      load({ day: "2027-01-05", plannedMinutes: 60 }),
      load({ day: "2027-01-06", plannedMinutes: 120 }),
      load({ day: "2027-01-09", capacityMinutes: 0, workDay: false }),
    ];
    expect(mostOpenDay(week)).toBe("2027-01-05");
  });
  it("picks the earliest on a tie", () => {
    expect(mostOpenDay([load({ day: "2027-01-04" }), load({ day: "2027-01-05" })])).toBe(
      "2027-01-04",
    );
  });
  it("is null when every day is full or off", () => {
    expect(mostOpenDay([load({ day: DAY, plannedMinutes: 480 })])).toBeNull();
    expect(mostOpenDay([load({ day: DAY, capacityMinutes: 0, workDay: false })])).toBeNull();
    expect(mostOpenDay([])).toBeNull();
  });
});

describe("weekdayWord", () => {
  it("says Today for today and the short weekday otherwise", () => {
    expect(weekdayWord(DAY, DAY, CHICAGO, tEn, "en-US")).toBe("Today");
    expect(weekdayWord("2027-01-05", DAY, CHICAGO, tEn, "en-US")).toBe("Tue");
    expect(weekdayWord("2027-01-05", DAY, TOKYO, tEn, "en-US")).toBe("Tue");
  });
});
