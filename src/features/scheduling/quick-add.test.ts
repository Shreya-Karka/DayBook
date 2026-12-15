import { describe, expect, it } from "vitest";
import { parseQuickAdd, resolveStart, toTicketInput } from "./quick-add";

const now = new Date(2026, 11, 14, 10, 30); // Monday 14 Dec 2026, 10:30

describe("parseQuickAdd", () => {
  it("pulls priority, day, time and duration out of the title", () => {
    const r = parseQuickAdd("Prep system design interview tomorrow 4pm 90m p1", now);
    expect(r).toEqual({
      title: "Prep system design interview",
      priority: "URGENT",
      day: new Date(2026, 11, 15),
      timeMin: 16 * 60,
      durationMinutes: 90,
    });
  });

  it("drops connector words only when they introduce something it understood", () => {
    expect(parseQuickAdd("Call vendor at 2:30pm for 1h", now)).toMatchObject({
      title: "Call vendor",
      timeMin: 14 * 60 + 30,
      durationMinutes: 60,
    });
    expect(parseQuickAdd("Look at logs", now).title).toBe("Look at logs");
  });

  it("understands weekday names, 'next', month names and m/d dates", () => {
    expect(parseQuickAdd("Review fri", now).day).toEqual(new Date(2026, 11, 18));
    expect(parseQuickAdd("Standup notes mon", now).day).toEqual(new Date(2026, 11, 14));
    expect(parseQuickAdd("Retro next mon", now).day).toEqual(new Date(2026, 11, 21));
    expect(parseQuickAdd("Renew cert jan 5", now).day).toEqual(new Date(2027, 0, 5));
    expect(parseQuickAdd("Ship 12/20", now).day).toEqual(new Date(2026, 11, 20));
  });

  it("accepts !high style priorities and 24-hour times", () => {
    expect(parseQuickAdd("Fix login bug !high 14:00", now)).toMatchObject({
      title: "Fix login bug",
      priority: "HIGH",
      timeMin: 14 * 60,
    });
  });

  it("keeps the whole text as the title when nothing is recognised", () => {
    expect(parseQuickAdd("Write the quarterly report", now)).toEqual({
      title: "Write the quarterly report",
    });
  });

  it("never returns an empty title", () => {
    expect(parseQuickAdd("tomorrow 4pm", now).title).toBe("tomorrow 4pm");
  });
});

describe("resolveStart", () => {
  it("uses today for a time later today, tomorrow for a time already passed", () => {
    expect(resolveStart(parseQuickAdd("A 3pm", now), now)).toEqual(new Date(2026, 11, 14, 15));
    expect(resolveStart(parseQuickAdd("B 9am", now), now)).toEqual(new Date(2026, 11, 15, 9));
  });

  it("returns null when no time was given", () => {
    expect(resolveStart(parseQuickAdd("C tomorrow", now), now)).toBeNull();
  });
});

describe("toTicketInput", () => {
  it("turns the day into a due date and the time into a planned start", () => {
    const r = parseQuickAdd("Prep interview tomorrow 4pm 90m p1", now);
    expect(toTicketInput(r, now)).toEqual({
      title: "Prep interview",
      priority: "URGENT",
      dueDate: "2026-12-15",
      scheduledStart: new Date(2026, 11, 15, 16, 0).toISOString(),
      durationMinutes: 90,
    });
  });

  it("gives a due date only when there is a day and no time", () => {
    expect(toTicketInput(parseQuickAdd("Send invoice friday", now), now)).toEqual({
      title: "Send invoice",
      dueDate: "2026-12-18",
    });
  });

  it("takes the day from the time when only a time is given", () => {
    const r = toTicketInput(parseQuickAdd("Call bank 9am", now), now);
    // 9am has passed at 10:30, so resolveStart moves it to tomorrow.
    expect(r.dueDate).toBe(toDay(r.scheduledStart));
  });

  it("leaves out everything the text did not say", () => {
    expect(toTicketInput(parseQuickAdd("Just a title", now), now)).toEqual({
      title: "Just a title",
    });
  });
});

function toDay(iso: string | undefined): string {
  const d = new Date(iso ?? "");
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

describe("repeat words (DB-199)", () => {
  it("reads every day, every weekday and every month", () => {
    expect(parseQuickAdd("Stand-up every day 9am", now)).toMatchObject({
      title: "Stand-up",
      repeat: "DAILY",
      day: new Date(2026, 11, 14),
      timeMin: 9 * 60,
    });
    expect(parseQuickAdd("Inbox zero every weekday", now)).toMatchObject({
      title: "Inbox zero",
      repeat: "WEEKDAYS",
    });
    expect(parseQuickAdd("Pay rent every month", now)).toMatchObject({
      title: "Pay rent",
      repeat: "MONTHLY:14",
    });
  });

  it("puts 'every Friday' on the coming Friday", () => {
    expect(parseQuickAdd("Weekly report every fri 4pm", now)).toMatchObject({
      title: "Weekly report",
      repeat: "WEEKLY:5",
      day: new Date(2026, 11, 18),
      timeMin: 16 * 60,
    });
  });

  it("repeats weekly on the day that was given", () => {
    expect(parseQuickAdd("1:1 with Sam wed weekly", now)).toMatchObject({
      title: "1:1 with Sam",
      repeat: "WEEKLY:3",
      day: new Date(2026, 11, 16),
    });
  });

  it("keeps a lone repeat word at the start as part of the title", () => {
    expect(parseQuickAdd("Weekly report", now)).toEqual({ title: "Weekly report" });
    expect(parseQuickAdd("Daily notes", now).repeat).toBeUndefined();
  });

  it("moves a weekday repeat that starts on a weekend to Monday", () => {
    const saturday = new Date(2026, 11, 19, 10, 0);
    expect(parseQuickAdd("Check alerts weekdays", saturday)).toMatchObject({
      repeat: "WEEKDAYS",
      day: new Date(2026, 11, 21),
    });
  });

  it("sends the rule with the new ticket", () => {
    expect(toTicketInput(parseQuickAdd("Water plants every sunday", now), now)).toEqual({
      title: "Water plants",
      repeat: "WEEKLY:0",
      dueDate: "2026-12-20",
    });
  });
});
