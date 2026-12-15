import { describe, expect, it } from "vitest";
import { formatSlot, groupByDay, loadWord } from "./scheduling.format";
import { tEn } from "@/i18n/test-utils";

const CHI = "America/Chicago";
const now = new Date("2027-01-04T14:00:00Z"); // Monday 8:00 AM in Chicago

describe("formatSlot", () => {
  it("says Today and Tomorrow, in the person's own time zone", () => {
    const slot = { start: "2027-01-04T17:00:00Z", end: "2027-01-04T18:00:00Z", day: "2027-01-04" };
    expect(formatSlot(slot, CHI, tEn, now, "en-US")).toBe("Today, 11:00 AM to 12:00 PM");
    const next = { start: "2027-01-05T15:00:00Z", end: "2027-01-05T16:30:00Z", day: "2027-01-05" };
    expect(formatSlot(next, CHI, tEn, now, "en-US")).toBe("Tomorrow, 9:00 AM to 10:30 AM");
  });

  it("names the weekday and date further out", () => {
    const slot = { start: "2027-01-06T15:00:00Z", end: "2027-01-06T16:00:00Z", day: "2027-01-06" };
    expect(formatSlot(slot, CHI, tEn, now, "en-US")).toBe("Wed, Jan 6, 9:00 AM to 10:00 AM");
  });
});

describe("loadWord", () => {
  it("describes how full the day is", () => {
    expect(loadWord(0, tEn)).toBe("Quiet day");
    expect(loadWord(0.4, tEn)).toBe("Some plans");
    expect(loadWord(0.9, tEn)).toBe("Busy day");
  });
});

describe("groupByDay", () => {
  it("keeps days in order and items within them", () => {
    const groups = groupByDay([
      { day: "2027-01-04", id: "a" },
      { day: "2027-01-05", id: "b" },
      { day: "2027-01-04", id: "c" },
    ]);
    expect(groups).toEqual([
      {
        day: "2027-01-04",
        items: [
          { day: "2027-01-04", id: "a" },
          { day: "2027-01-04", id: "c" },
        ],
      },
      { day: "2027-01-05", items: [{ day: "2027-01-05", id: "b" }] },
    ]);
  });
});
