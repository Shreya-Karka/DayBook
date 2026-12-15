import { describe, expect, it } from "vitest";
import {
  compareByUrgency,
  dayInZone,
  isOverdue,
  planTicketUpdate,
  type TicketState,
} from "./ticket.rules";

const now = new Date("2026-12-14T16:00:00Z");
const base: TicketState = {
  title: "Write spec",
  description: "",
  status: "TODO",
  priority: "MEDIUM",
  scheduledStart: new Date("2026-12-15T15:00:00Z"),
  durationMinutes: 60,
  rescheduleCount: 0,
  completedAt: null,
  dueDate: null,
  repeat: null,
};

describe("planTicketUpdate", () => {
  it("records a new due date as YYYY-MM-DD and ignores the same date again", () => {
    const plan = planTicketUpdate(base, { dueDate: "2026-12-20" }, now);
    expect(plan.changes.dueDate?.toISOString()).toBe("2026-12-20T00:00:00.000Z");
    expect(plan.events).toEqual([
      { type: "DUE_DATE_CHANGED", fromValue: null, toValue: "2026-12-20" },
    ]);
    const same = planTicketUpdate(
      { ...base, dueDate: new Date("2026-12-20T00:00:00.000Z") },
      { dueDate: "2026-12-20" },
      now,
    );
    expect(same.events).toEqual([]);
  });

  it("clears a due date", () => {
    const plan = planTicketUpdate(
      { ...base, dueDate: new Date("2026-12-20T00:00:00.000Z") },
      { dueDate: null },
      now,
    );
    expect(plan.changes).toEqual({ dueDate: null });
    expect(plan.events[0]).toMatchObject({ fromValue: "2026-12-20", toValue: null });
  });

  it("counts a move from one time to another as a reschedule", () => {
    const plan = planTicketUpdate(base, { scheduledStart: "2026-12-16T15:00:00Z" }, now);
    expect(plan.changes.rescheduleCount).toBe(1);
    expect(plan.events).toEqual([
      {
        type: "RESCHEDULED",
        fromValue: "2026-12-15T15:00:00.000Z",
        toValue: "2026-12-16T15:00:00.000Z",
      },
    ]);
  });

  it("records but does not count a move within the same day or to an earlier day", () => {
    const sameDay = planTicketUpdate(base, { scheduledStart: "2026-12-15T19:00:00Z" }, now);
    expect(sameDay.events[0]?.type).toBe("RESCHEDULED");
    expect(sameDay.changes.rescheduleCount).toBeUndefined();

    const earlier = planTicketUpdate(base, { scheduledStart: "2026-12-14T19:00:00Z" }, now);
    expect(earlier.events[0]?.type).toBe("RESCHEDULED");
    expect(earlier.changes.rescheduleCount).toBeUndefined();
  });

  it("decides 'later day' in the person's own time zone", () => {
    // 15:00Z Dec 15 -> 04:00Z Dec 16 is the next day in UTC, but both are
    // Dec 15 in Chicago (09:00 and 22:00).
    const input = { scheduledStart: "2026-12-16T04:00:00Z" };
    expect(planTicketUpdate(base, input, now, "UTC").changes.rescheduleCount).toBe(1);
    expect(
      planTicketUpdate(base, input, now, "America/Chicago").changes.rescheduleCount,
    ).toBeUndefined();
  });

  it("does not count first scheduling or unscheduling as a reschedule", () => {
    const scheduled = planTicketUpdate(
      { ...base, scheduledStart: null },
      { scheduledStart: "2026-12-16T15:00:00Z" },
      now,
    );
    expect(scheduled.events[0]?.type).toBe("SCHEDULED");
    expect(scheduled.changes.rescheduleCount).toBeUndefined();

    const unscheduled = planTicketUpdate(base, { scheduledStart: null }, now);
    expect(unscheduled.events[0]?.type).toBe("UNSCHEDULED");
  });

  it("treats the same instant in another format as no change", () => {
    const plan = planTicketUpdate(base, { scheduledStart: "2026-12-15T09:00:00-06:00" }, now);
    expect(plan).toEqual({ changes: {}, events: [] });
  });

  it("stamps completedAt when done and clears it when reopened", () => {
    const done = planTicketUpdate(base, { status: "DONE" }, now);
    expect(done.changes.completedAt).toEqual(now);
    const reopened = planTicketUpdate(
      { ...base, status: "DONE", completedAt: now },
      { status: "TODO" },
      now,
    );
    expect(reopened.changes.completedAt).toBeNull();
  });

  it("ignores fields that did not change", () => {
    expect(planTicketUpdate(base, { title: "Write spec", priority: "MEDIUM" }, now).events).toEqual(
      [],
    );
  });
});

describe("isOverdue", () => {
  it("is true only for unfinished work whose time block has ended", () => {
    const t = {
      status: "TODO" as const,
      scheduledStart: "2026-12-14T14:00:00Z",
      durationMinutes: 60,
    };
    expect(isOverdue(t, now)).toBe(true);
    expect(isOverdue({ ...t, status: "DONE" }, now)).toBe(false);
    expect(isOverdue({ ...t, scheduledStart: "2026-12-14T15:30:00Z" }, now)).toBe(false);
    expect(isOverdue({ ...t, scheduledStart: null }, now)).toBe(false);
  });
});

describe("compareByUrgency", () => {
  it("sorts by priority, then by scheduled time, then by age", () => {
    const t = (priority: "URGENT" | "LOW", scheduledStart: string | null, createdAt: string) => ({
      priority,
      scheduledStart,
      createdAt,
    });
    const sorted = [
      t("LOW", null, "1"),
      t("URGENT", null, "2"),
      t("URGENT", "2026-12-15", "3"),
      t("URGENT", "2026-12-14", "4"),
    ].sort(compareByUrgency);
    expect(sorted.map((x) => x.createdAt)).toEqual(["4", "3", "2", "1"]);
  });
});

describe("dayInZone", () => {
  it("gives the local calendar day, and falls back to UTC for an unknown zone", () => {
    const t = new Date("2026-12-16T03:00:00Z");
    expect(dayInZone(t, "America/Chicago")).toBe("2026-12-15");
    expect(dayInZone(t, "Australia/Sydney")).toBe("2026-12-16");
    expect(dayInZone(t, "Not/AZone")).toBe("2026-12-16");
  });
});

describe("planTicketUpdate and repeat (DB-199)", () => {
  it("records setting, changing and stopping a repeat", () => {
    const set = planTicketUpdate(base, { repeat: "DAILY" }, new Date());
    expect(set.changes).toEqual({ repeat: "DAILY" });
    expect(set.events).toEqual([{ type: "REPEAT_CHANGED", fromValue: null, toValue: "DAILY" }]);

    const stop = planTicketUpdate({ ...base, repeat: "DAILY" }, { repeat: null }, new Date());
    expect(stop.events).toEqual([{ type: "REPEAT_CHANGED", fromValue: "DAILY", toValue: null }]);

    expect(
      planTicketUpdate({ ...base, repeat: "DAILY" }, { repeat: "DAILY" }, new Date()).events,
    ).toEqual([]);
  });
});
