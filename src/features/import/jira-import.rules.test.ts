import { describe, expect, it } from "vitest";
import { mapPriority, mapStatus, readDueDate, readJiraCsv } from "./jira-import.rules";
import { IMPORT_MAX_ROWS } from "./import.types";

// Shaped like a real Jira Cloud export: extra columns, one Labels column per
// label, a description over several lines and Jira's own date format.
const EXPORT = [
  "Summary,Issue key,Issue id,Issue Type,Status,Priority,Description,Due date,Labels,Labels,Status Category",
  'Fix login,WEB-1,10001,Bug,In Review,Highest,"Steps:\n1. open, then ""sign in""",15/Dec/26 12:00 AM,auth,urgent,In Progress',
  "Write docs,WEB-2,10002,Task,Done,Low,,,,,Done",
  "Plan Q1,web-3,10003,Story,Backlog,Medium,Rough plan,2027-01-04,,,To Do",
].join("\n");

describe("readJiraCsv", () => {
  it("maps a Jira export's fields to tickets", () => {
    const result = readJiraCsv(EXPORT);
    expect(result).toEqual({
      ok: true,
      problems: [],
      rows: [
        {
          line: 2,
          key: "WEB-1",
          title: "Fix login",
          description: 'Steps:\n1. open, then "sign in"\n\nLabels: auth, urgent',
          priority: "URGENT",
          status: "IN_PROGRESS",
          dueDate: "2026-12-15",
        },
        {
          line: 3,
          key: "WEB-2",
          title: "Write docs",
          description: "",
          priority: "LOW",
          status: "DONE",
          dueDate: null,
        },
        {
          line: 4,
          key: "WEB-3",
          title: "Plan Q1",
          description: "Rough plan",
          priority: "MEDIUM",
          status: "TODO",
          dueDate: "2027-01-04",
        },
      ],
    });
  });

  it("lists rows it can't read with the reason, and keeps the rest", () => {
    const csv = [
      "Issue key,Summary,Due date",
      "WEB-1,Good,",
      ",No key,",
      "not a key,Bad key,",
      "WEB-1,Same key again,",
      "WEB-4,,",
      "WEB-5,Bad date,31/Feb/26",
    ].join("\n");
    const result = readJiraCsv(csv);
    if (!result.ok) throw new Error("expected rows");
    expect(result.rows.map((r) => r.key)).toEqual(["WEB-1"]);
    expect(result.problems).toEqual([
      { line: 3, key: null, reason: "noKey" },
      { line: 4, key: "NOT A KEY", reason: "badKey" },
      { line: 5, key: "WEB-1", reason: "duplicateKey" },
      { line: 6, key: "WEB-4", reason: "noSummary" },
      { line: 7, key: "WEB-5", reason: "badDueDate" },
    ]);
  });

  it("turns down files it can't use at all", () => {
    expect(readJiraCsv("")).toEqual({ ok: false, problem: "empty" });
    expect(readJiraCsv("Issue key,Summary\n")).toEqual({ ok: false, problem: "empty" });
    expect(readJiraCsv("Name,Email\nA,b")).toEqual({ ok: false, problem: "notJira" });
    expect(readJiraCsv('Issue key,Summary\nWEB-1,"open')).toEqual({
      ok: false,
      problem: "badQuotes",
    });
    const tooMany = ["Issue key,Summary"];
    for (let i = 1; i <= IMPORT_MAX_ROWS + 1; i++) tooMany.push(`WEB-${i},Ticket ${i}`);
    expect(readJiraCsv(tooMany.join("\n"))).toEqual({ ok: false, problem: "tooManyRows" });
  });

  it("shortens titles and descriptions to what a ticket can hold", () => {
    const result = readJiraCsv(
      `Issue key,Summary,Description\nWEB-1,${"t".repeat(250)},${"d".repeat(10_050)}`,
    );
    if (!result.ok) throw new Error("expected rows");
    expect(result.rows[0]?.title).toHaveLength(200);
    expect(result.rows[0]?.description).toHaveLength(10_000);
  });
});

describe("field mapping", () => {
  it("maps Jira priorities, with Medium for anything unknown", () => {
    expect(
      ["Highest", "Blocker", "High", "Major", "Medium", "Low", "Trivial", "P9", ""].map(
        mapPriority,
      ),
    ).toEqual(["URGENT", "URGENT", "HIGH", "HIGH", "MEDIUM", "LOW", "LOW", "MEDIUM", "MEDIUM"]);
  });

  it("prefers the status category, then common status names", () => {
    expect(mapStatus("Waiting for vendor", "Done")).toBe("DONE");
    expect(mapStatus("Closed")).toBe("DONE");
    expect(mapStatus("In QA")).toBe("IN_PROGRESS");
    expect(mapStatus("Selected for Development")).toBe("TODO");
  });

  it("reads Jira and ISO due dates and turns down impossible ones", () => {
    expect(readDueDate("3/Jan/27 9:00 AM")).toBe("2027-01-03");
    expect(readDueDate("03/jan/2027")).toBe("2027-01-03");
    expect(readDueDate("2027-01-03T10:00:00")).toBe("2027-01-03");
    expect(readDueDate("  ")).toBe("");
    expect(readDueDate("next week")).toBeNull();
    expect(readDueDate("31/Apr/27")).toBeNull();
    expect(readDueDate("3/Foo/27")).toBeNull();
  });
});
