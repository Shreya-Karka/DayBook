import { describe, expect, it } from "vitest";
import { parseQuickAdd, resolveStart } from "./quick-add";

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
