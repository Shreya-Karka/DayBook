import { describe, expect, it } from "vitest";
import {
  formatDuration,
  formatLocale,
  regionWeekStart,
  resolveFormats,
  usesTwelveHours,
} from "./formats";
import { formatDay, formatTime } from "@/lib/dates";
import { visibleDays, weekStart } from "@/features/calendar-view/calendar-view";

const AFTERNOON = new Date(2026, 11, 15, 14, 30); // Tue, Dec 15 2026, 2:30 PM local

describe("format region (DB-162)", () => {
  it("takes the browser's region for the app's language", () => {
    expect(formatLocale("en", "en-GB,en;q=0.9")).toBe("en-GB");
    expect(formatLocale("en", "de-DE,en-US;q=0.8")).toBe("en-US");
  });

  it("never borrows a region from another language", () => {
    expect(formatLocale("en", "de-DE,fr;q=0.8")).toBe("en");
    expect(formatLocale("en", null)).toBe("en");
    expect(formatLocale("en", "*, not a tag!!")).toBe("en");
  });
});

describe("dates and times by region (DB-162)", () => {
  it("writes US English month first with a 12-hour clock", () => {
    const { locale } = resolveFormats("en-US");
    expect(formatDay(AFTERNOON, locale)).toBe("Tue, Dec 15");
    expect(formatTime(AFTERNOON, locale)).toMatch(/^2:30\sPM$/);
    expect(usesTwelveHours(locale)).toBe(true);
  });

  it("writes UK English day first with a 24-hour clock", () => {
    const { locale } = resolveFormats("en-GB");
    expect(formatDay(AFTERNOON, locale)).toBe("Tue 15 Dec");
    expect(formatTime(AFTERNOON, locale)).toBe("14:30");
    expect(usesTwelveHours(locale)).toBe(false);
  });

  it("writes German dates and times the German way", () => {
    const { locale } = resolveFormats("de-DE");
    expect(formatDay(AFTERNOON, locale)).toBe("Di., 15. Dez.");
    expect(formatTime(AFTERNOON, locale)).toBe("14:30");
  });

  it("lets Settings pick the clock over the region", () => {
    const us24 = resolveFormats("en-US", { clock: "24" }).locale;
    const uk12 = resolveFormats("en-GB", { clock: "12" }).locale;
    expect(formatTime(AFTERNOON, us24)).toBe("14:30");
    expect(formatTime(AFTERNOON, uk12)).toMatch(/^2:30\spm$/i);
    // The rest of the date keeps the region's shape.
    expect(formatDay(AFTERNOON, uk12)).toBe("Tue 15 Dec");
  });
});

describe("first day of the week (DB-162)", () => {
  it("follows the region", () => {
    expect(regionWeekStart("en-US")).toBe(0);
    expect(regionWeekStart("en-GB")).toBe(1);
    expect(regionWeekStart("de-DE")).toBe(1);
    expect(regionWeekStart("en")).toBe(0); // English alone means the US
  });

  it("lets Settings pick over the region", () => {
    expect(resolveFormats("en-US", { weekStart: 1 }).weekStart).toBe(1);
    expect(resolveFormats("en-GB", { weekStart: 0 }).weekStart).toBe(0);
    expect(resolveFormats("en-GB", { weekStart: null }).weekStart).toBe(1);
  });

  it("starts the Calendar week on Sunday or Monday", () => {
    // Wednesday, Jan 6 2027.
    expect(weekStart("2027-01-06", 1)).toBe("2027-01-04");
    expect(weekStart("2027-01-06", 0)).toBe("2027-01-03");
    // A Sunday starts its own week when weeks start on Sunday.
    expect(weekStart("2027-01-10", 0)).toBe("2027-01-10");
    expect(weekStart("2027-01-10", 1)).toBe("2027-01-04");
    expect(visibleDays("2027-01-06", "week", 0)[6]).toBe("2027-01-09");
  });
});

describe("lengths of time (DB-162)", () => {
  it("keeps the short English form", () => {
    expect(formatDuration(90, "en-US")).toBe("1h 30m");
    expect(formatDuration(45, "en-GB")).toBe("45m");
    expect(formatDuration(120, "en")).toBe("2h");
  });

  it("uses the language's own units", () => {
    expect(formatDuration(45, "de-DE")).toMatch(/^45\s?min/i);
  });

  it("still says 0m when the browser's formatter drops zero units (DB-257)", () => {
    const intl = Intl as unknown as { DurationFormat?: unknown };
    const original = intl.DurationFormat;
    // Like Chrome: units that are zero are left out, so 0 minutes is "".
    intl.DurationFormat = class {
      format(d: { hours?: number; minutes?: number }) {
        return [d.hours ? `${d.hours}h` : "", d.minutes ? `${d.minutes}m` : ""]
          .filter(Boolean)
          .join(" ");
      }
    };
    try {
      expect(formatDuration(0, "en")).toBe("0m");
      expect(formatDuration(90, "en")).toBe("1h 30m");
    } finally {
      intl.DurationFormat = original;
    }
  });
});
