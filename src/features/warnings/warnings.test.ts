import { describe, expect, it } from "vitest";
import type { TicketDto } from "@/features/tickets/ticket.types";
import {
  attentionList,
  isMovedOften,
  isPastDue,
  isPlannedTimePassed,
  meetingClash,
  MOVED_OFTEN,
  needsTime,
} from "./warnings";
import { clashNote, dayLoadWarning, movedTimes, overdueReason } from "./warnings.format";
import { tEn } from "@/i18n/test-utils";

const now = new Date(2026, 11, 15, 10, 0); // Tue Dec 15, 10:00 on this machine (Chicago in tests)

function ticket(over: Partial<TicketDto> = {}): TicketDto {
  return {
    id: "t1",
    key: "WRK-1",
    number: 1,
    workspaceId: "w1",
    title: "Write report",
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
    createdAt: "2026-12-10T10:00:00.000Z",
    updatedAt: "2026-12-10T10:00:00.000Z",
    ...over,
  };
}

describe("isPastDue", () => {
  it("is true only once the due day has fully passed", () => {
    expect(isPastDue(ticket({ dueDate: "2026-12-14" }), now)).toBe(true);
    expect(isPastDue(ticket({ dueDate: "2026-12-15" }), now)).toBe(false); // due today
    expect(isPastDue(ticket({ dueDate: "2026-12-16" }), now)).toBe(false);
  });

  it("never nags about done tickets or tickets with no due date", () => {
    expect(isPastDue(ticket({ dueDate: "2026-12-01", status: "DONE" }), now)).toBe(false);
    expect(isPastDue(ticket(), now)).toBe(false);
  });
});

describe("isPlannedTimePassed", () => {
  it("is true when the planned block has ended and the ticket isn't done", () => {
    const planned = { scheduledStart: new Date(2026, 11, 15, 8, 0).toISOString() };
    expect(isPlannedTimePassed(ticket(planned), now)).toBe(true); // 8 to 9 AM, now 10
    expect(isPlannedTimePassed(ticket({ ...planned, durationMinutes: 180 }), now)).toBe(false);
    expect(isPlannedTimePassed(ticket({ ...planned, status: "DONE" }), now)).toBe(false);
  });
});

describe("needsTime", () => {
  it("flags urgent, open tickets with no time planned", () => {
    expect(needsTime(ticket({ priority: "URGENT" }))).toBe(true);
    expect(needsTime(ticket({ priority: "HIGH" }))).toBe(false);
    expect(needsTime(ticket({ priority: "URGENT", status: "DONE" }))).toBe(false);
    expect(
      needsTime(ticket({ priority: "URGENT", scheduledStart: "2026-12-16T15:00:00.000Z" })),
    ).toBe(false);
  });
});

describe("isMovedOften", () => {
  it(`starts at ${MOVED_OFTEN} moves`, () => {
    expect(isMovedOften(ticket({ rescheduleCount: 2 }))).toBe(false);
    expect(isMovedOften(ticket({ rescheduleCount: 3 }))).toBe(true);
    expect(isMovedOften(ticket({ rescheduleCount: 5, status: "DONE" }))).toBe(false);
    expect(movedTimes(4, tEn)).toBe("Moved 4 times");
    expect(movedTimes(1, tEn)).toBe("Moved 1 time");
  });
});

describe("attentionList", () => {
  it("lists overdue tickets, the longest late first, then urgent ones with no time", () => {
    const a = ticket({ id: "a", dueDate: "2026-12-12" });
    const b = ticket({ id: "b", dueDate: "2026-12-10" });
    const c = ticket({ id: "c", priority: "URGENT", dueDate: "2026-12-20" });
    const d = ticket({ id: "d", priority: "URGENT" });
    // Urgent and overdue: listed once, as overdue.
    const e = ticket({ id: "e", priority: "URGENT", dueDate: "2026-12-11" });
    const fine = ticket({ id: "f", dueDate: "2026-12-18" });

    const out = attentionList([a, b, c, d, e, fine], now);
    expect(out.overdue.map((t) => t.id)).toEqual(["b", "e", "a"]);
    expect(out.needsTime.map((t) => t.id)).toEqual(["c", "d"]);
  });

  it("is empty when all is well", () => {
    expect(attentionList([ticket({ dueDate: "2026-12-20" })], now)).toEqual({
      overdue: [],
      needsTime: [],
      clashes: [],
    });
  });
});

describe("warning words", () => {
  const CHI = "America/Chicago";
  const monday = new Date("2026-12-14T16:00:00Z"); // Mon 10 AM Chicago
  const load = (over: object) => ({
    day: "2026-12-17",
    plannedMinutes: 600,
    capacityMinutes: 480,
    overMinutes: 120,
    workDay: true,
    ...over,
  });

  it("says how far a day goes past the workday", () => {
    expect(dayLoadWarning(load({}), CHI, tEn, monday, "en-US")).toBe(
      "Thu, Dec 17: 2h over your workday",
    );
    expect(
      dayLoadWarning(load({ day: "2026-12-15", overMinutes: 90 }), CHI, tEn, monday, "en-US"),
    ).toBe("Tomorrow: 1h 30m over your workday");
  });

  it("says when work is planned on a day off, and nothing when the day fits", () => {
    expect(
      dayLoadWarning(
        load({ day: "2026-12-19", workDay: false, capacityMinutes: 0, plannedMinutes: 60 }),
        CHI,
        tEn,
        monday,
        "en-US",
      ),
    ).toBe("Sat, Dec 19: 1h planned on a day off");
    expect(dayLoadWarning(load({ overMinutes: 0 }), CHI, tEn, monday)).toBeNull();
    expect(
      dayLoadWarning(load({ workDay: false, plannedMinutes: 0, overMinutes: 0 }), CHI, tEn, monday),
    ).toBeNull();
  });

  it("explains why a ticket is overdue", () => {
    expect(overdueReason(ticket({ dueDate: "2026-12-12" }), tEn, now)).toBe("Was due Sat, Dec 12");
    expect(overdueReason(ticket({ scheduledStart: "2026-12-15T14:00:00.000Z" }), tEn, now)).toBe(
      "Planned time passed",
    );
  });
});

describe("meetings that clash with planned work (DB-40)", () => {
  // Wed Dec 16, 2:00 to 3:00 PM on this machine.
  const planned = ticket({
    scheduledStart: new Date(2026, 11, 16, 14, 0).toISOString(),
    durationMinutes: 60,
  });
  const meeting = (h: number, m: number, minutes: number) => ({
    start: new Date(2026, 11, 16, h, m).toISOString(),
    end: new Date(2026, 11, 16, h, m + minutes).toISOString(),
  });

  it("finds a meeting that overlaps the planned time", () => {
    const m = meeting(14, 30, 60);
    expect(meetingClash(planned, [m], now)).toEqual(m);
  });

  it("ignores meetings that only touch the edges", () => {
    expect(meetingClash(planned, [meeting(13, 0, 60), meeting(15, 0, 30)], now)).toBeNull();
  });

  it("returns the earliest of several clashes", () => {
    const early = meeting(13, 30, 60);
    expect(meetingClash(planned, [meeting(14, 45, 30), early], now)).toEqual(early);
  });

  it("doesn't nag about done, unplanned or finished work", () => {
    const m = meeting(14, 0, 60);
    expect(meetingClash({ ...planned, status: "DONE" }, [m], now)).toBeNull();
    expect(meetingClash({ ...planned, scheduledStart: null }, [m], now)).toBeNull();
    const later = new Date(2026, 11, 16, 15, 0);
    expect(meetingClash(planned, [m], later)).toBeNull();
  });

  it("lists clashes in the attention panel, but not twice for overdue work", () => {
    const m = meeting(14, 0, 30);
    const second = ticket({
      id: "t2",
      scheduledStart: new Date(2026, 11, 16, 9, 0).toISOString(),
    });
    const out = attentionList([planned, second], now, [m, meeting(9, 30, 15)]);
    expect(out.clashes.map((c) => c.ticket.id)).toEqual(["t2", "t1"]);

    const late = ticket({
      id: "t3",
      dueDate: "2026-12-14",
      scheduledStart: new Date(2026, 11, 16, 14, 0).toISOString(),
    });
    expect(attentionList([late], now, [m]).clashes).toEqual([]);
  });

  it("has no clashes without a calendar", () => {
    expect(attentionList([planned], now).clashes).toEqual([]);
  });

  it("says when the clashing meeting is", () => {
    expect(clashNote(meeting(14, 30, 60), tEn, "en-US")).toBe(
      "Clashes with a meeting Wed, Dec 16, 2:30 PM",
    );
  });
});
