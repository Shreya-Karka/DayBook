import { describe, expect, it } from "vitest";
import { formatRepeat, nextRepeatDay, parseRepeat, planRepeatCopy, repeatsOn } from "./repeat";

describe("parseRepeat and formatRepeat", () => {
  it("reads every kind of rule and writes it back the same", () => {
    for (const text of ["DAILY", "WEEKDAYS", "WEEKLY:1", "WEEKLY:1,3,5", "MONTHLY:31"]) {
      const rule = parseRepeat(text);
      expect(rule).not.toBeNull();
      expect(formatRepeat(rule!)).toBe(text);
    }
  });

  it("rejects rules that are not exactly right", () => {
    for (const text of ["", "WEEKLY", "WEEKLY:", "WEEKLY:7", "WEEKLY:3,1", "WEEKLY:1,1"]) {
      expect(parseRepeat(text)).toBeNull();
    }
    for (const text of ["MONTHLY:0", "MONTHLY:32", "MONTHLY:05", "YEARLY", "daily"]) {
      expect(parseRepeat(text)).toBeNull();
    }
    expect(parseRepeat(null)).toBeNull();
  });

  it("sorts weekdays and drops repeats when writing", () => {
    expect(formatRepeat({ kind: "WEEKLY", days: [5, 1, 1] })).toBe("WEEKLY:1,5");
  });
});

describe("repeatsOn", () => {
  it("knows weekdays from weekends", () => {
    const weekdays = parseRepeat("WEEKDAYS")!;
    expect(repeatsOn(weekdays, "2026-12-18")).toBe(true); // Friday
    expect(repeatsOn(weekdays, "2026-12-19")).toBe(false); // Saturday
    expect(repeatsOn(weekdays, "2026-12-20")).toBe(false); // Sunday
  });

  it("puts the 31st on the last day of a short month", () => {
    const rule = parseRepeat("MONTHLY:31")!;
    expect(repeatsOn(rule, "2027-02-28")).toBe(true);
    expect(repeatsOn(rule, "2028-02-29")).toBe(true); // leap year
    expect(repeatsOn(rule, "2028-02-28")).toBe(false);
    expect(repeatsOn(rule, "2027-04-30")).toBe(true);
    expect(repeatsOn(rule, "2027-03-31")).toBe(true);
    expect(repeatsOn(rule, "2027-03-30")).toBe(false);
  });
});

describe("nextRepeatDay", () => {
  it("puts a daily ticket finished today on tomorrow", () => {
    expect(nextRepeatDay(parseRepeat("DAILY")!, "2026-12-15", "2026-12-15")).toBe("2026-12-16");
  });

  it("goes from Friday to Monday for weekdays", () => {
    expect(nextRepeatDay(parseRepeat("WEEKDAYS")!, "2026-12-18", "2026-12-18")).toBe("2026-12-21");
  });

  it("never lands in the past when a ticket is finished late", () => {
    // Last Monday's weekly ticket, finished on Wednesday: next is the coming Monday.
    expect(nextRepeatDay(parseRepeat("WEEKLY:1")!, "2026-12-07", "2026-12-09")).toBe("2026-12-14");
    // Yesterday's daily ticket, finished today: the next one is today.
    expect(nextRepeatDay(parseRepeat("DAILY")!, "2026-12-14", "2026-12-15")).toBe("2026-12-15");
  });

  it("goes past the planned day when a ticket is finished early", () => {
    // Friday's ticket finished on Wednesday: next is the Friday after.
    expect(nextRepeatDay(parseRepeat("WEEKLY:5")!, "2026-12-18", "2026-12-16")).toBe("2026-12-25");
  });

  it("picks the next of several weekdays", () => {
    const rule = parseRepeat("WEEKLY:1,3,5")!;
    expect(nextRepeatDay(rule, "2026-12-14", "2026-12-14")).toBe("2026-12-16");
    expect(nextRepeatDay(rule, "2026-12-18", "2026-12-18")).toBe("2026-12-21");
  });

  it("crosses month and year ends", () => {
    expect(nextRepeatDay(parseRepeat("MONTHLY:31")!, "2027-01-31", "2027-01-31")).toBe(
      "2027-02-28",
    );
    expect(nextRepeatDay(parseRepeat("MONTHLY:1")!, "2026-12-01", "2026-12-15")).toBe("2027-01-01");
    expect(nextRepeatDay(parseRepeat("DAILY")!, "2026-12-31", "2026-12-31")).toBe("2027-01-01");
  });
});

describe("planRepeatCopy", () => {
  const chicago = "America/Chicago";

  it("does nothing for a ticket that doesn't repeat", () => {
    expect(
      planRepeatCopy({ repeat: null, scheduledStart: null, dueDate: null }, new Date(), chicago),
    ).toBeNull();
  });

  it("keeps the time of day across a clock change", () => {
    // 9 AM in Chicago on Saturday Mar 13 2027 (UTC-6); clocks go forward on Sunday.
    const start = new Date("2027-03-13T15:00:00Z");
    const copy = planRepeatCopy(
      { repeat: "DAILY", scheduledStart: start, dueDate: null },
      new Date("2027-03-13T16:00:00Z"),
      chicago,
    )!;
    expect(copy.day).toBe("2027-03-14");
    // 9 AM on Sunday is now UTC-5.
    expect(copy.scheduledStart?.toISOString()).toBe("2027-03-14T14:00:00.000Z");
    expect(copy.dueDay).toBeNull();
  });

  it("uses the person's day, not the server's", () => {
    // 10 PM Monday in Chicago is already Tuesday in UTC.
    const start = new Date("2026-12-15T04:00:00Z");
    const copy = planRepeatCopy(
      { repeat: "WEEKDAYS", scheduledStart: start, dueDate: null },
      new Date("2026-12-15T04:30:00Z"),
      chicago,
    )!;
    expect(copy.day).toBe("2026-12-15");
    expect(copy.scheduledStart?.toISOString()).toBe("2026-12-16T04:00:00.000Z");
  });

  it("moves the due date along when the ticket had one", () => {
    const copy = planRepeatCopy(
      { repeat: "MONTHLY:31", scheduledStart: null, dueDate: new Date("2027-01-31T00:00:00Z") },
      new Date("2027-01-30T12:00:00Z"),
      chicago,
    )!;
    expect(copy).toEqual({ day: "2027-02-28", scheduledStart: null, dueDay: "2027-02-28" });
  });

  it("gives an undated ticket a due date, counting from today", () => {
    const copy = planRepeatCopy(
      { repeat: "DAILY", scheduledStart: null, dueDate: null },
      new Date("2026-12-15T18:00:00Z"),
      chicago,
    )!;
    expect(copy.dueDay).toBe("2026-12-16");
  });
});
