import { describe, expect, it } from "vitest";
import type { TicketDto } from "@/features/tickets/ticket.types";
import { isTypingTarget, searchTickets, shortcutFor, type KeyPress } from "./shortcuts";

const press = (key: string, more: Partial<KeyPress> = {}): KeyPress => ({
  key,
  typing: false,
  dialogOpen: false,
  ...more,
});

describe("shortcutFor (DB-38)", () => {
  it("maps each key to its action", () => {
    expect(shortcutFor(press("c"))).toBe("create");
    expect(shortcutFor(press("n"))).toBe("create");
    expect(shortcutFor(press("/"))).toBe("search");
    expect(shortcutFor(press("t"))).toBe("today");
    expect(shortcutFor(press("b"))).toBe("board");
    expect(shortcutFor(press("w"))).toBe("week");
    expect(shortcutFor(press("?", { key: "?" }))).toBe("help");
  });

  it("works with Caps Lock or Shift on a letter", () => {
    expect(shortcutFor(press("B"))).toBe("board");
  });

  it("does nothing for other keys", () => {
    expect(shortcutFor(press("x"))).toBeNull();
    expect(shortcutFor(press("Enter"))).toBeNull();
    expect(shortcutFor(press("ArrowLeft"))).toBeNull();
  });

  it("never fires while typing in a box", () => {
    expect(shortcutFor(press("b", { typing: true }))).toBeNull();
    expect(shortcutFor(press("/", { typing: true }))).toBeNull();
  });

  it("leaves the keys to an open dialog or panel", () => {
    expect(shortcutFor(press("t", { dialogOpen: true }))).toBeNull();
  });

  it("leaves Ctrl, Cmd and Alt combinations to the browser", () => {
    expect(shortcutFor(press("c", { ctrlKey: true }))).toBeNull(); // copy
    expect(shortcutFor(press("t", { metaKey: true }))).toBeNull(); // new tab
    expect(shortcutFor(press("b", { altKey: true }))).toBeNull();
  });

  it("fires once when a key is held down, and not mid-composition", () => {
    expect(shortcutFor(press("t", { repeat: true }))).toBeNull();
    expect(shortcutFor(press("t", { isComposing: true }))).toBeNull();
  });
});

describe("isTypingTarget", () => {
  it("counts text boxes, text areas, lists and editable text", () => {
    expect(isTypingTarget({ tagName: "INPUT", type: "text" })).toBe(true);
    expect(isTypingTarget({ tagName: "INPUT", type: "search" })).toBe(true);
    expect(isTypingTarget({ tagName: "INPUT" })).toBe(true);
    expect(isTypingTarget({ tagName: "TEXTAREA" })).toBe(true);
    expect(isTypingTarget({ tagName: "SELECT" })).toBe(true);
    expect(isTypingTarget({ tagName: "DIV", isContentEditable: true })).toBe(true);
  });

  it("does not count buttons, checkboxes or the page itself", () => {
    expect(isTypingTarget({ tagName: "INPUT", type: "checkbox" })).toBe(false);
    expect(isTypingTarget({ tagName: "BUTTON" })).toBe(false);
    expect(isTypingTarget({ tagName: "BODY" })).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});

let n = 0;
function ticket(title: string, more: Partial<TicketDto> = {}): TicketDto {
  n += 1;
  return {
    id: `t${n}`,
    key: `WRK-${n}`,
    number: n,
    workspaceId: "w",
    title,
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
    createdAt: "2027-01-01T00:00:00Z",
    updatedAt: `2027-01-01T00:00:${String(n).padStart(2, "0")}Z`,
    ...more,
  };
}

describe("searchTickets", () => {
  const list = [
    ticket("Prep interview questions", { key: "WRK-1", number: 1 }),
    ticket("Write release notes", { key: "WRK-2", number: 2 }),
    ticket("Interview notes for Dana", { key: "WRK-12", number: 12 }),
    ticket("Old interview", { key: "WRK-13", number: 13, status: "DONE" }),
  ];
  const keys = (q: string) => searchTickets(list, q).map((t) => t.key);

  it("finds a ticket by its full key, any case", () => {
    expect(keys("wrk-12")[0]).toBe("WRK-12");
  });

  it("finds a ticket by its number alone", () => {
    expect(keys("2")[0]).toBe("WRK-2");
  });

  it("puts key matches before title matches", () => {
    expect(keys("wrk-1")).toEqual(["WRK-1", "WRK-12", "WRK-13"]);
  });

  it("matches every word of the title, in any order", () => {
    expect(keys("notes dana")).toEqual(["WRK-12"]);
    expect(keys("dana notes")).toEqual(["WRK-12"]);
  });

  it("puts titles that start with the words first, and done work last", () => {
    expect(keys("interview")).toEqual(["WRK-12", "WRK-1", "WRK-13"]);
  });

  it("finds nothing for words that aren't there", () => {
    expect(keys("budget")).toEqual([]);
  });

  it("shows recent work that isn't done when nothing is typed", () => {
    expect(keys("  ")).toEqual(["WRK-12", "WRK-2", "WRK-1"]);
  });

  it("keeps to the limit", () => {
    expect(searchTickets(list, "", 2)).toHaveLength(2);
  });
});
