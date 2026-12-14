import { describe, expect, it } from "vitest";
import { compareTickets, dueLabel, groupByStatus } from "./ticket.format";
import { applyPatch, inversePatch } from "./ticket.optimistic";
import type { TicketDto } from "./ticket.types";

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
    noteCount: 0,
    followUpCount: 0,
    followUpDoneCount: 0,
    createdAt: "2026-12-10T10:00:00.000Z",
    updatedAt: "2026-12-10T10:00:00.000Z",
    ...over,
  };
}

describe("dueLabel", () => {
  it("is empty without a due date", () => {
    expect(dueLabel(ticket(), now)).toBeNull();
  });
  it("says today, tomorrow, a later day or overdue", () => {
    expect(dueLabel(ticket({ dueDate: "2026-12-15" }), now)).toEqual({
      text: "Due today",
      tone: "soon",
    });
    expect(dueLabel(ticket({ dueDate: "2026-12-16" }), now)?.text).toBe("Due tomorrow");
    expect(dueLabel(ticket({ dueDate: "2026-12-20" }), now)?.tone).toBe("later");
    const late = dueLabel(ticket({ dueDate: "2026-12-12" }), now);
    expect(late?.tone).toBe("overdue");
    expect(late?.text.startsWith("Overdue")).toBe(true);
  });
  it("never calls a done ticket overdue", () => {
    expect(dueLabel(ticket({ dueDate: "2026-12-12", status: "DONE" }), now)?.tone).toBe("later");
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
