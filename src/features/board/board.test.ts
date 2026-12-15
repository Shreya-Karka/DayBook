import { describe, expect, it } from "vitest";
import type { TicketDto } from "@/features/tickets/ticket.types";
import {
  boardColumns,
  DEFAULT_VIEW,
  hiddenCount,
  neighbourStatus,
  plannedLabel,
  togglePriority,
  type BoardView,
} from "./board";
import { tEn } from "@/i18n/test-utils";

// Monday 4 Jan 2027, 8:00 AM in Chicago (2:00 PM UTC, 11 PM in Tokyo).
const NOW = new Date("2027-01-04T14:00:00Z");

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

const titles = (list: TicketDto[]) => list.map((t) => t.title);

describe("boardColumns", () => {
  it("puts each ticket in the column for its status", () => {
    const cols = boardColumns(
      [
        ticket({ title: "a", status: "TODO" }),
        ticket({ title: "b", status: "IN_PROGRESS" }),
        ticket({ title: "c", status: "DONE" }),
      ],
      DEFAULT_VIEW,
    );
    expect(titles(cols.TODO)).toEqual(["a"]);
    expect(titles(cols.IN_PROGRESS)).toEqual(["b"]);
    expect(titles(cols.DONE)).toEqual(["c"]);
  });

  it("gives three empty columns when there are no tickets", () => {
    expect(boardColumns([], DEFAULT_VIEW)).toEqual({ TODO: [], IN_PROGRESS: [], DONE: [] });
  });

  it("sorts by urgency first, then the soonest due date, then the newest", () => {
    const cols = boardColumns(
      [
        ticket({ title: "low", priority: "LOW", dueDate: "2027-01-02" }),
        ticket({ title: "high later", priority: "HIGH", dueDate: "2027-01-09" }),
        ticket({ title: "high soon", priority: "HIGH", dueDate: "2027-01-05" }),
        ticket({ title: "high no date", priority: "HIGH" }),
        ticket({ title: "urgent", priority: "URGENT" }),
        ticket({
          title: "high no date newer",
          priority: "HIGH",
          createdAt: "2027-01-03T00:00:00Z",
        }),
      ],
      DEFAULT_VIEW,
    );
    expect(titles(cols.TODO)).toEqual([
      "urgent",
      "high soon",
      "high later",
      "high no date newer",
      "high no date",
      "low",
    ]);
  });

  it("sorts by due date when asked, with no due date last", () => {
    const view: BoardView = { priorities: [], sort: "due" };
    const cols = boardColumns(
      [
        ticket({ title: "none", priority: "URGENT" }),
        ticket({ title: "later", dueDate: "2027-01-09" }),
        ticket({ title: "soon", priority: "LOW", dueDate: "2027-01-05" }),
      ],
      view,
    );
    expect(titles(cols.TODO)).toEqual(["soon", "later", "none"]);
  });

  it("shows only the chosen urgencies", () => {
    const view: BoardView = { priorities: ["URGENT", "HIGH"], sort: "urgency" };
    const cols = boardColumns(
      [
        ticket({ title: "u", priority: "URGENT" }),
        ticket({ title: "m", priority: "MEDIUM" }),
        ticket({ title: "h", priority: "HIGH", status: "DONE" }),
      ],
      view,
    );
    expect(titles(cols.TODO)).toEqual(["u"]);
    expect(titles(cols.DONE)).toEqual(["h"]);
  });

  it("does not change the list it was given", () => {
    const list = [ticket({ priority: "LOW" }), ticket({ priority: "URGENT" })];
    const before = list.map((t) => t.id);
    boardColumns(list, DEFAULT_VIEW);
    expect(list.map((t) => t.id)).toEqual(before);
  });
});

describe("togglePriority", () => {
  it("turns one urgency on, keeping the usual order", () => {
    const view = togglePriority({ priorities: ["LOW"], sort: "due" }, "URGENT");
    expect(view).toEqual({ priorities: ["URGENT", "LOW"], sort: "due" });
  });

  it("turns an urgency off", () => {
    expect(
      togglePriority({ priorities: ["HIGH", "LOW"], sort: "urgency" }, "HIGH").priorities,
    ).toEqual(["LOW"]);
  });

  it("goes back to All when the last one is turned off", () => {
    expect(togglePriority({ priorities: ["HIGH"], sort: "urgency" }, "HIGH").priorities).toEqual(
      [],
    );
  });

  it("treats all four turned on as All", () => {
    const view = togglePriority(
      { priorities: ["URGENT", "HIGH", "MEDIUM"], sort: "urgency" },
      "LOW",
    );
    expect(view.priorities).toEqual([]);
  });
});

describe("hiddenCount", () => {
  const list = [
    ticket({ priority: "URGENT" }),
    ticket({ priority: "LOW" }),
    ticket({ priority: "LOW" }),
  ];

  it("is zero with no filter", () => {
    expect(hiddenCount(list, DEFAULT_VIEW)).toBe(0);
  });

  it("counts the tickets the filter hides", () => {
    expect(hiddenCount(list, { priorities: ["URGENT"], sort: "urgency" })).toBe(2);
  });
});

describe("neighbourStatus", () => {
  it("moves right and left between the columns", () => {
    expect(neighbourStatus("TODO", 1)).toBe("IN_PROGRESS");
    expect(neighbourStatus("IN_PROGRESS", 1)).toBe("DONE");
    expect(neighbourStatus("DONE", -1)).toBe("IN_PROGRESS");
    expect(neighbourStatus("IN_PROGRESS", -1)).toBe("TODO");
  });

  it("stops at the edges instead of wrapping around", () => {
    expect(neighbourStatus("TODO", -1)).toBeNull();
    expect(neighbourStatus("DONE", 1)).toBeNull();
  });
});

describe("plannedLabel", () => {
  it("says Today and the time in the person's time zone", () => {
    expect(plannedLabel("2027-01-04T21:00:00Z", "America/Chicago", tEn, NOW, "en-US")).toBe(
      "Today, 3:00 PM",
    );
  });

  it("says Tomorrow for the next day", () => {
    expect(plannedLabel("2027-01-05T15:30:00Z", "America/Chicago", tEn, NOW, "en-US")).toBe(
      "Tomorrow, 9:30 AM",
    );
  });

  it("uses the person's day, not the server's: Tokyo is already on Tuesday", () => {
    // At NOW it is 11 PM Monday in Tokyo, and 3:00 PM UTC is midnight Tuesday there.
    expect(plannedLabel("2027-01-04T15:00:00Z", "Asia/Tokyo", tEn, NOW, "en-US")).toBe(
      "Tomorrow, 12:00 AM",
    );
  });

  it("gives the weekday and date further out", () => {
    expect(plannedLabel("2027-01-07T15:30:00Z", "America/Chicago", tEn, NOW, "en-US")).toBe(
      "Thu, Jan 7, 9:30 AM",
    );
  });
});
