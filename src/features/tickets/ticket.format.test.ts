import { describe, expect, it } from "vitest";
import {
  compareTickets,
  describeEvent,
  dueLabel,
  groupByStatus,
  movedLabel,
  repeatLabel,
  timeAgo,
} from "./ticket.format";
import { applyPatch, inversePatch } from "./ticket.optimistic";
import type { TicketDto, TicketEventDto } from "./ticket.types";
import { tEn as tt } from "@/i18n/test-utils";

const now = new Date(2026, 11, 15, 10, 0); // Tue Dec 15, 10:00 local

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

describe("dueLabel", () => {
  it("is empty without a due date", () => {
    expect(dueLabel(ticket(), tt, now)).toBeNull();
  });
  it("says today, tomorrow, a later day or overdue", () => {
    expect(dueLabel(ticket({ dueDate: "2026-12-15" }), tt, now)).toEqual({
      text: "Due today",
      tone: "soon",
    });
    expect(dueLabel(ticket({ dueDate: "2026-12-16" }), tt, now)?.text).toBe("Due tomorrow");
    expect(dueLabel(ticket({ dueDate: "2026-12-20" }), tt, now)?.tone).toBe("later");
    const late = dueLabel(ticket({ dueDate: "2026-12-12" }), tt, now);
    expect(late?.tone).toBe("overdue");
    expect(late?.text.startsWith("Overdue")).toBe(true);
  });
  it("never calls a done ticket overdue", () => {
    expect(dueLabel(ticket({ dueDate: "2026-12-12", status: "DONE" }), tt, now)?.tone).toBe(
      "later",
    );
  });
});

describe("list order", () => {
  it("puts the nearest due date first, then urgency, then newest", () => {
    const a = ticket({ id: "a", dueDate: "2026-12-20" });
    const b = ticket({ id: "b", dueDate: "2026-12-16" });
    const c = ticket({ id: "c", priority: "URGENT" });
    const d = ticket({ id: "d", createdAt: "2026-12-12T00:00:00.000Z" });
    expect([a, c, d, b].sort(compareTickets).map((t) => t.id)).toEqual(["b", "a", "c", "d"]);
  });
  it("groups by status", () => {
    const g = groupByStatus([ticket({ id: "x", status: "DONE" }), ticket({ id: "y" })]);
    expect(g.TODO.map((t) => t.id)).toEqual(["y"]);
    expect(g.IN_PROGRESS).toEqual([]);
    expect(g.DONE.map((t) => t.id)).toEqual(["x"]);
  });
});

describe("optimistic edits", () => {
  it("applies a change and marks completion when moved to done", () => {
    const next = applyPatch(ticket(), { status: "DONE", dueDate: "2026-12-18" }, now);
    expect(next.status).toBe("DONE");
    expect(next.dueDate).toBe("2026-12-18");
    expect(next.completedAt).toBe(now.toISOString());
    expect(applyPatch(next, { status: "TODO" }, now).completedAt).toBeNull();
  });
  it("builds the undo patch from the values before the change", () => {
    const before = ticket({ priority: "LOW", dueDate: null });
    expect(inversePatch(before, { priority: "URGENT", dueDate: "2026-12-18" })).toEqual({
      priority: "LOW",
      dueDate: null,
    });
  });
});

function event(over: Partial<TicketEventDto>): TicketEventDto {
  return {
    id: "e",
    type: "CREATED",
    fromValue: null,
    toValue: null,
    actorName: "Asha",
    createdAt: now.toISOString(),
    ...over,
  };
}

describe("history lines", () => {
  it("describes every kind of change in plain words", () => {
    expect(describeEvent(event({}), tt, now)).toBe("Created the ticket");
    expect(
      describeEvent(
        event({ type: "STATUS_CHANGED", fromValue: "TODO", toValue: "IN_PROGRESS" }),
        tt,
        now,
      ),
    ).toBe("Moved it to Doing");
    expect(
      describeEvent(
        event({ type: "PRIORITY_CHANGED", fromValue: "LOW", toValue: "URGENT" }),
        tt,
        now,
      ),
    ).toBe("Changed urgency from Low to Urgent");
    expect(
      describeEvent(event({ type: "DURATION_CHANGED", fromValue: "60", toValue: "90" }), tt, now),
    ).toBe("Changed the estimate from 1h to 1h 30m");
    expect(
      describeEvent(event({ type: "DUE_DATE_CHANGED", toValue: "2026-12-18" }), tt, now),
    ).toMatch(/^Set the due date to /);
    expect(
      describeEvent(event({ type: "DUE_DATE_CHANGED", fromValue: "2026-12-18" }), tt, now),
    ).toMatch(/^Removed the due date/);
    const moved = describeEvent(
      event({
        type: "RESCHEDULED",
        fromValue: new Date(2026, 11, 15, 9, 0).toISOString(),
        toValue: new Date(2026, 11, 16, 14, 0).toISOString(),
      }),
      tt,
      now,
    );
    expect(moved.startsWith("Moved it from Today")).toBe(true);
    expect(moved).toContain("to Tomorrow");
  });

  it("says how long ago, then the date", () => {
    expect(timeAgo(new Date(now.getTime() - 20_000).toISOString(), tt, now)).toBe("just now");
    expect(timeAgo(new Date(now.getTime() - 5 * 60_000).toISOString(), tt, now)).toBe("5m ago");
    expect(timeAgo(new Date(now.getTime() - 3 * 3_600_000).toISOString(), tt, now)).toBe("3h ago");
  });

  it("shows the moved count only once a ticket has been pushed back", () => {
    expect(movedLabel(ticket(), tt)).toBeNull();
    expect(movedLabel(ticket({ rescheduleCount: 3 }), tt)).toBe("Moved 3×");
  });
});

describe("repeatLabel (DB-199)", () => {
  it("says how a ticket repeats in plain words", () => {
    expect(repeatLabel("DAILY", tt, "en-US")).toBe("Every day");
    expect(repeatLabel("WEEKDAYS", tt, "en-US")).toBe("Every weekday");
    expect(repeatLabel("WEEKLY:0,1,3", tt, "en-US")).toBe("Every Monday, Wednesday, and Sunday");
    expect(repeatLabel("MONTHLY:15", tt, "en-US")).toBe("Every month on day 15");
    expect(repeatLabel(null, tt, "en-US")).toBe("Doesn't repeat");
  });

  it("describes repeat changes in the history", () => {
    const e = (fromValue: string | null, toValue: string | null): TicketEventDto => ({
      id: "e",
      type: "REPEAT_CHANGED",
      fromValue,
      toValue,
      actorName: "Asha",
      createdAt: "2026-12-14T10:00:00Z",
    });
    expect(describeEvent(e(null, "WEEKLY:1"), tt, new Date(), "en-US")).toBe(
      "Set it to repeat: Every Monday",
    );
    expect(describeEvent(e("WEEKLY:1", null), tt)).toBe("Stopped it repeating");
  });
});
