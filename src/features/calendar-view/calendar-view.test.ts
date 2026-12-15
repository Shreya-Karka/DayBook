import { describe, expect, it } from "vitest";
import {
  daySegments,
  dropMinute,
  EDGE_MAX_STEP,
  EDGE_PX,
  edgeScrollStep,
  hourLabel,
  keyChange,
  layoutLanes,
  movedBeyondSlop,
  nowLine,
  rangeLabel,
  resizedDuration,
  snap,
  stepFocus,
  TOUCH_SLOP_PX,
  visibleDays,
  weekStart,
  workBands,
} from "./calendar-view";
import { minuteInZone } from "@/lib/zoned-time";

const CHICAGO = "America/Chicago";
const TOKYO = "Asia/Tokyo";
const HOURS = {
  workdayStartMin: 9 * 60,
  workdayEndMin: 17 * 60,
  workDays: [1, 2, 3, 4, 5],
  lunchStartMin: null,
  lunchEndMin: null,
};

describe("weekStart and visibleDays", () => {
  it("starts the week on Monday", () => {
    expect(weekStart("2027-01-06")).toBe("2027-01-04"); // Wednesday
    expect(weekStart("2027-01-04")).toBe("2027-01-04"); // Monday
    expect(weekStart("2027-01-10")).toBe("2027-01-04"); // Sunday belongs to the week before
  });

  it("crosses a year end", () => {
    expect(weekStart("2027-01-01")).toBe("2026-12-28");
  });

  it("shows seven days in Week view and one in Day view", () => {
    expect(visibleDays("2027-01-06", "week")).toEqual([
      "2027-01-04",
      "2027-01-05",
      "2027-01-06",
      "2027-01-07",
      "2027-01-08",
      "2027-01-09",
      "2027-01-10",
    ]);
    expect(visibleDays("2027-01-06", "day")).toEqual(["2027-01-06"]);
  });

  it("steps a week or a day", () => {
    expect(stepFocus("2027-01-06", "week", 1)).toBe("2027-01-13");
    expect(stepFocus("2027-01-06", "day", -1)).toBe("2027-01-05");
  });
});

describe("snap", () => {
  it("rounds to the nearest quarter hour and stays in bounds", () => {
    expect(snap(547)).toBe(540);
    expect(snap(553)).toBe(555);
    expect(snap(-20)).toBe(0);
    expect(snap(1500)).toBe(1440);
  });
});

describe("daySegments", () => {
  const week = visibleDays("2027-01-04", "week");

  it("places a block at its time in the person's time zone", () => {
    // 3:00 PM UTC is 9:00 AM in Chicago.
    const segs = daySegments(
      new Date("2027-01-05T15:00:00Z"),
      new Date("2027-01-05T16:30:00Z"),
      week,
      CHICAGO,
    );
    expect(segs).toEqual([
      { day: "2027-01-05", startMin: 540, endMin: 630, fromBefore: false, goesOn: false },
    ]);
  });

  it("splits work that runs past midnight into two days (edge)", () => {
    const segs = daySegments(
      new Date("2027-01-06T05:00:00Z"), // 11 PM Tuesday in Chicago
      new Date("2027-01-06T07:00:00Z"), // 1 AM Wednesday
      week,
      CHICAGO,
    );
    expect(segs).toEqual([
      { day: "2027-01-05", startMin: 1380, endMin: 1440, fromBefore: false, goesOn: true },
      { day: "2027-01-06", startMin: 0, endMin: 60, fromBefore: true, goesOn: false },
    ]);
  });

  it("leaves out blocks outside the shown days", () => {
    expect(
      daySegments(
        new Date("2027-01-12T15:00:00Z"),
        new Date("2027-01-12T16:00:00Z"),
        week,
        CHICAGO,
      ),
    ).toEqual([]);
  });

  it("uses the wall clock on the day the clocks go forward (edge)", () => {
    // 14 Mar 2027 in Chicago: 9:00 AM CDT is 14:00 UTC.
    const segs = daySegments(
      new Date("2027-03-14T14:00:00Z"),
      new Date("2027-03-14T15:00:00Z"),
      ["2027-03-14"],
      CHICAGO,
    );
    expect(segs[0]).toMatchObject({ startMin: 540, endMin: 600 });
  });

  it("follows the chosen time zone", () => {
    // 3:00 PM UTC Tuesday is midnight Wednesday in Tokyo.
    const segs = daySegments(
      new Date("2027-01-05T15:00:00Z"),
      new Date("2027-01-05T16:00:00Z"),
      week,
      TOKYO,
    );
    expect(segs).toEqual([
      { day: "2027-01-06", startMin: 0, endMin: 60, fromBefore: false, goesOn: false },
    ]);
  });
});

describe("layoutLanes", () => {
  it("gives a lone block the whole width", () => {
    expect(layoutLanes([{ id: "a", startMin: 540, endMin: 600 }]).get("a")).toEqual({
      lane: 0,
      lanes: 1,
    });
  });

  it("puts overlapping blocks side by side", () => {
    const laid = layoutLanes([
      { id: "a", startMin: 540, endMin: 660 },
      { id: "b", startMin: 600, endMin: 690 },
      { id: "c", startMin: 670, endMin: 720 },
    ]);
    expect(laid.get("a")).toEqual({ lane: 0, lanes: 2 });
    expect(laid.get("b")).toEqual({ lane: 1, lanes: 2 });
    // c starts after a ends, so it reuses the first column.
    expect(laid.get("c")).toEqual({ lane: 0, lanes: 2 });
  });

  it("treats back-to-back blocks as not overlapping (edge)", () => {
    const laid = layoutLanes([
      { id: "a", startMin: 540, endMin: 600 },
      { id: "b", startMin: 600, endMin: 660 },
    ]);
    expect(laid.get("a")).toEqual({ lane: 0, lanes: 1 });
    expect(laid.get("b")).toEqual({ lane: 0, lanes: 1 });
  });
});

describe("workBands", () => {
  it("shades the working day", () => {
    expect(workBands("2027-01-04", HOURS)).toEqual([{ startMin: 540, endMin: 1020 }]);
  });

  it("has no working time on a day off", () => {
    expect(workBands("2027-01-09", HOURS)).toEqual([]); // Saturday
  });

  it("takes lunch out", () => {
    expect(workBands("2027-01-04", { ...HOURS, lunchStartMin: 720, lunchEndMin: 780 })).toEqual([
      { startMin: 540, endMin: 720 },
      { startMin: 780, endMin: 1020 },
    ]);
  });

  it("ignores a lunch outside the working day (edge)", () => {
    expect(workBands("2027-01-04", { ...HOURS, lunchStartMin: 1080, lunchEndMin: 1140 })).toEqual([
      { startMin: 540, endMin: 1020 },
    ]);
  });
});

describe("dropMinute and resizedDuration", () => {
  const HOUR_PX = 48;

  it("turns a drop position into a quarter-hour time", () => {
    expect(dropMinute(9 * HOUR_PX + 13, HOUR_PX, 0, 60)).toBe(555); // 9:16 rounds to 9:15
  });

  it("keeps where the block was grabbed", () => {
    expect(dropMinute(10 * HOUR_PX, HOUR_PX, HOUR_PX / 2, 60)).toBe(570);
  });

  it("keeps the block inside the day (edge)", () => {
    expect(dropMinute(23.9 * HOUR_PX, HOUR_PX, 0, 120)).toBe(1320);
    expect(dropMinute(-10, HOUR_PX, 0, 60)).toBe(0);
  });

  it("resizes from the bottom edge, at least 15 minutes, at most 12 hours", () => {
    expect(resizedDuration(540, 11 * HOUR_PX, HOUR_PX)).toBe(120);
    expect(resizedDuration(540, 9 * HOUR_PX, HOUR_PX)).toBe(15);
    expect(resizedDuration(60, 24 * HOUR_PX, HOUR_PX)).toBe(720);
  });
});

describe("keyChange", () => {
  const t = { scheduledStart: "2027-01-05T15:00:00.000Z", durationMinutes: 60 };

  it("moves a quarter hour with up and down", () => {
    expect(keyChange(t, "ArrowDown", false, CHICAGO)).toEqual({
      scheduledStart: "2027-01-05T15:15:00.000Z",
    });
    expect(keyChange(t, "ArrowUp", false, CHICAGO)).toEqual({
      scheduledStart: "2027-01-05T14:45:00.000Z",
    });
  });

  it("moves a day with left and right, same clock time across a clock change", () => {
    const sat = { scheduledStart: "2027-03-13T15:00:00.000Z", durationMinutes: 60 }; // 9 AM CST
    // Sunday 14 March is CDT, so 9 AM is 14:00 UTC.
    expect(keyChange(sat, "ArrowRight", false, CHICAGO)).toEqual({
      scheduledStart: "2027-03-14T14:00:00.000Z",
    });
  });

  it("changes the length with Shift, within limits", () => {
    expect(keyChange(t, "ArrowDown", true, CHICAGO)).toEqual({ durationMinutes: 75 });
    expect(keyChange({ ...t, durationMinutes: 15 }, "ArrowUp", true, CHICAGO)).toBeNull();
  });

  it("ignores other keys", () => {
    expect(keyChange(t, "a", false, CHICAGO)).toBeNull();
  });
});

describe("nowLine", () => {
  it("is on today's column at the person's time", () => {
    const now = new Date("2027-01-05T15:30:00Z");
    expect(nowLine(visibleDays("2027-01-05", "week"), now, CHICAGO)).toEqual({
      day: "2027-01-05",
      minute: 570,
    });
  });

  it("is hidden when today isn't shown", () => {
    expect(nowLine(["2027-01-12"], new Date("2027-01-05T15:30:00Z"), CHICAGO)).toBeNull();
  });
});

describe("labels", () => {
  it("names the week and the day", () => {
    expect(rangeLabel(visibleDays("2027-01-06", "week"), "en-US")).toBe("Jan 4 – 10, 2027");
    expect(rangeLabel(["2027-01-06"], "en-US")).toBe("Wednesday, Jan 6, 2027");
  });

  it("names a week across a year end", () => {
    expect(rangeLabel(visibleDays("2027-01-01", "week"), "en-US")).toBe(
      "Dec 28, 2026 – Jan 3, 2027",
    );
  });

  it("names hours", () => {
    expect(hourLabel(9, "en-US")).toBe("9 AM");
    expect(hourLabel(15, "en-US")).toBe("3 PM");
  });
});

describe("minuteInZone", () => {
  it("reads the wall clock", () => {
    expect(minuteInZone(new Date("2027-03-14T14:00:00Z"), CHICAGO)).toBe(540);
    expect(minuteInZone(new Date("2027-01-05T15:00:00Z"), TOKYO)).toBe(0);
  });
});

describe("touch dragging (DB-218)", () => {
  it("treats a small wobble as resting and a longer move as a scroll", () => {
    expect(movedBeyondSlop({ x: 100, y: 100 }, { x: 104, y: 106 })).toBe(false);
    expect(movedBeyondSlop({ x: 100, y: 100 }, { x: 100, y: 100 + TOUCH_SLOP_PX + 1 })).toBe(true);
    expect(movedBeyondSlop({ x: 100, y: 100 }, { x: 130, y: 100 })).toBe(true);
  });

  it("scrolls up near the top edge and down near the bottom edge", () => {
    expect(edgeScrollStep(300, 0, 600)).toBe(0);
    expect(edgeScrollStep(0, 0, 600)).toBe(-EDGE_MAX_STEP);
    expect(edgeScrollStep(600, 0, 600)).toBe(EDGE_MAX_STEP);
    const slow = edgeScrollStep(EDGE_PX - 4, 0, 600);
    expect(slow).toBeLessThan(0);
    expect(slow).toBeGreaterThan(-EDGE_MAX_STEP);
    expect(edgeScrollStep(600 - EDGE_PX + 4, 0, 600)).toBeGreaterThan(0);
  });

  it("never scrolls faster than the cap, even past the edge", () => {
    expect(edgeScrollStep(-50, 0, 600)).toBe(-EDGE_MAX_STEP);
    expect(edgeScrollStep(900, 0, 600)).toBe(EDGE_MAX_STEP);
  });

  it("doesn't scroll a box too short to have a middle", () => {
    expect(edgeScrollStep(10, 0, EDGE_PX)).toBe(0);
  });
});
