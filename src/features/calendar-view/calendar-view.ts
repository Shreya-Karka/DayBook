import type { UserSettingsDto } from "@/features/settings/settings.types";
import { addDayKey, dayInZone, minuteInZone, weekdayOfDayKey, zonedTime } from "@/lib/zoned-time";

/**
 * The rules behind the week and day calendar (DB-35). Pure functions, no
 * React: which days are shown, where a ticket or meeting sits in a day,
 * how overlapping blocks share a column, and what time a drop means.
 * Every "minute" here is minutes after midnight in the person's own time
 * zone, so the calendar looks the same on any computer.
 */

export type CalendarMode = "week" | "day";

export const DAY_MINUTES = 24 * 60;
/** Drops, moves and resizes land on a quarter hour. */
export const SNAP_MINUTES = 15;
/** The shortest a ticket can be made by dragging its edge. */
export const MIN_DURATION = 15;
/** The longest, so a slip of the mouse can't make a three-day ticket. */
export const MAX_DURATION = 12 * 60;

/**
 * The first day of the week the day is in. Weeks start on Monday unless the
 * person's region or Settings say Sunday (DB-162); `firstDay` is 0 for Sunday.
 */
export function weekStart(day: string, firstDay: number = 1): string {
  const weekday = weekdayOfDayKey(day); // 0 = Sunday
  return addDayKey(day, -((weekday - firstDay + 7) % 7));
}

/** The days on screen: seven from the week's first day in Week view, one in Day view. */
export function visibleDays(focus: string, mode: CalendarMode, firstDay: number = 1): string[] {
  if (mode === "day") return [focus];
  const first = weekStart(focus, firstDay);
  return Array.from({ length: 7 }, (_, i) => addDayKey(first, i));
}

/** Where Previous and Next go: a week or a day. */
export function stepFocus(focus: string, mode: CalendarMode, step: -1 | 1): string {
  return addDayKey(focus, step * (mode === "week" ? 7 : 1));
}

/** Rounds to the nearest quarter hour and keeps the result inside [min, max]. */
export function snap(minutes: number, min = 0, max = DAY_MINUTES): number {
  const rounded = Math.round(minutes / SNAP_MINUTES) * SNAP_MINUTES;
  return Math.min(max, Math.max(min, rounded));
}

/** One stretch of time drawn in one day column. */
export interface DaySegment {
  day: string;
  startMin: number;
  endMin: number;
  /** It started on an earlier day (drawn with a flat top). */
  fromBefore: boolean;
  /** It goes on into the next day (drawn with a flat bottom). */
  goesOn: boolean;
}

/**
 * Splits a time range into the pieces that fall on each shown day, in the
 * person's time zone. Work from 11 PM to 1 AM becomes two pieces.
 */
export function daySegments(
  start: Date,
  end: Date,
  days: string[],
  timeZone: string,
): DaySegment[] {
  const out: DaySegment[] = [];
  for (const day of days) {
    const dayStart = zonedTime(day, 0, timeZone).getTime();
    const dayEnd = zonedTime(addDayKey(day, 1), 0, timeZone).getTime();
    const s = Math.max(start.getTime(), dayStart);
    const e = Math.min(end.getTime(), dayEnd);
    if (e <= s) continue;
    // Minutes are read off the wall clock, so 9 AM sits at 9 AM even on the
    // day the clocks change.
    const startMin = s === dayStart ? 0 : minuteInZone(new Date(s), timeZone);
    const endMin = e === dayEnd ? DAY_MINUTES : minuteInZone(new Date(e), timeZone);
    out.push({
      day,
      startMin,
      // When the clocks go back, an hour repeats; keep the block at least visible.
      endMin: Math.max(endMin, startMin + 1),
      fromBefore: start.getTime() < dayStart,
      goesOn: end.getTime() > dayEnd,
    });
  }
  return out;
}

export interface Laid {
  /** Which side-by-side column the block is in, from 0. */
  lane: number;
  /** How many columns its group of overlapping blocks needs. */
  lanes: number;
}

/**
 * Overlapping blocks in a day sit side by side. Blocks are taken earliest
 * first and each goes into the first free column; a group of blocks that
 * overlap one another shares the same column count.
 */
export function layoutLanes<T extends { id: string; startMin: number; endMin: number }>(
  items: T[],
): Map<string, Laid> {
  const sorted = [...items].sort(
    (a, b) => a.startMin - b.startMin || b.endMin - a.endMin || a.id.localeCompare(b.id),
  );
  const result = new Map<string, Laid>();
  let group: { id: string; lane: number }[] = [];
  let laneEnds: number[] = [];
  let groupEnd = -1;

  const closeGroup = () => {
    for (const g of group) result.set(g.id, { lane: g.lane, lanes: laneEnds.length });
    group = [];
    laneEnds = [];
  };

  for (const item of sorted) {
    if (item.startMin >= groupEnd) closeGroup();
    let lane = laneEnds.findIndex((end) => end <= item.startMin);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(item.endMin);
    } else {
      laneEnds[lane] = item.endMin;
    }
    group.push({ id: item.id, lane });
    groupEnd = Math.max(groupEnd, item.endMin);
  }
  closeGroup();
  return result;
}

type Hours = Pick<
  UserSettingsDto,
  "workdayStartMin" | "workdayEndMin" | "workDays" | "lunchStartMin" | "lunchEndMin"
>;

/** The working stretches of a day, lunch taken out. None on a day off. */
export function workBands(day: string, hours: Hours): { startMin: number; endMin: number }[] {
  if (!hours.workDays.includes(weekdayOfDayKey(day))) return [];
  const { workdayStartMin: start, workdayEndMin: end, lunchStartMin, lunchEndMin } = hours;
  if (
    lunchStartMin === null ||
    lunchEndMin === null ||
    lunchEndMin <= start ||
    lunchStartMin >= end
  ) {
    return [{ startMin: start, endMin: end }];
  }
  return [
    { startMin: start, endMin: Math.max(start, lunchStartMin) },
    { startMin: Math.min(end, lunchEndMin), endMin: end },
  ].filter((b) => b.endMin > b.startMin);
}

/** The instant a drop on a day at a minute means, in the person's time zone. */
export function dropInstant(day: string, minute: number, timeZone: string): Date {
  return zonedTime(day, minute, timeZone);
}

/**
 * Where a drop lands. y is the pointer's distance from the top of the day
 * column, grabOffset how far below the block's top it was grabbed. The
 * block stays inside the day.
 */
export function dropMinute(
  y: number,
  hourPx: number,
  grabOffsetPx: number,
  durationMinutes: number,
): number {
  const raw = ((y - grabOffsetPx) / hourPx) * 60;
  return snap(raw, 0, Math.max(0, DAY_MINUTES - Math.min(durationMinutes, DAY_MINUTES)));
}

/** The new length while dragging the bottom edge, snapped and kept sensible. */
export function resizedDuration(startMin: number, pointerY: number, hourPx: number): number {
  const endMin = (pointerY / hourPx) * 60;
  return snap(endMin - startMin, MIN_DURATION, MAX_DURATION);
}

/** A ticket as the calendar needs it. */
export interface Placed {
  scheduledStart: string;
  durationMinutes: number;
}

/**
 * The change a key press asks for on a focused ticket: up and down move it
 * by a quarter hour, left and right by a day, and with Shift up and down
 * make it shorter or longer. Null when the key does nothing.
 */
export function keyChange(
  t: Placed,
  key: string,
  shift: boolean,
  timeZone: string,
): { scheduledStart?: string; durationMinutes?: number } | null {
  const start = new Date(t.scheduledStart);
  if (shift && (key === "ArrowUp" || key === "ArrowDown")) {
    const next = Math.min(
      MAX_DURATION,
      Math.max(MIN_DURATION, t.durationMinutes + (key === "ArrowDown" ? 1 : -1) * SNAP_MINUTES),
    );
    return next === t.durationMinutes ? null : { durationMinutes: next };
  }
  if (key === "ArrowUp" || key === "ArrowDown") {
    const step = (key === "ArrowDown" ? 1 : -1) * SNAP_MINUTES * 60_000;
    return { scheduledStart: new Date(start.getTime() + step).toISOString() };
  }
  if (key === "ArrowLeft" || key === "ArrowRight") {
    // Same clock time on the day before or after, even across a clock change.
    const day = dayInZone(start, timeZone);
    const minute = minuteInZone(start, timeZone);
    const next = addDayKey(day, key === "ArrowRight" ? 1 : -1);
    return { scheduledStart: zonedTime(next, minute, timeZone).toISOString() };
  }
  return null;
}

/** Where the "now" line sits, or null when today isn't one of the days shown. */
export function nowLine(
  days: string[],
  now: Date,
  timeZone: string,
): { day: string; minute: number } | null {
  const day = dayInZone(now, timeZone);
  if (!days.includes(day)) return null;
  return { day, minute: minuteInZone(now, timeZone) };
}

/** "Dec 14 – 20, 2026", "Dec 28, 2026 – Jan 3, 2027" or "Monday, Dec 14, 2026". */
export function rangeLabel(days: string[], locale?: string): string {
  const at = (d: string) => new Date(`${d}T12:00:00Z`);
  const first = days[0]!;
  const last = days[days.length - 1]!;
  if (days.length === 1) {
    return new Intl.DateTimeFormat(locale, {
      timeZone: "UTC",
      weekday: "long",
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(at(first));
  }
  return new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  })
    .formatRange(at(first), at(last))
    .replace(/\u2009/g, " "); // Some browsers put thin spaces around the dash.
}

/** "9 AM" style labels for the hour lines. */
export function hourLabel(hour: number, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { timeZone: "UTC", hour: "numeric" }).format(
    new Date(Date.UTC(2000, 0, 1, hour)),
  );
}

/*
 * Touch dragging (DB-218). Phones don't fire the browser's own drag and
 * drop, so the Calendar runs its own on a touch screen: press and hold a
 * ticket still for a moment, then slide it. Moving sooner is a scroll.
 */

/** How long a finger must rest on a ticket before it can be dragged. */
export const LONG_PRESS_MS = 300;
/** How far a finger may wander during that wait and still count as resting. */
export const TOUCH_SLOP_PX = 10;

export interface Point {
  x: number;
  y: number;
}

/** True once a finger has moved far enough that it means to scroll. */
export function movedBeyondSlop(from: Point, to: Point, slop: number = TOUCH_SLOP_PX): boolean {
  return Math.hypot(to.x - from.x, to.y - from.y) > slop;
}

/** How close to an edge a dragged ticket starts to scroll the view. */
export const EDGE_PX = 48;
/** The fastest that scroll goes, in pixels per frame. */
export const EDGE_MAX_STEP = 14;

/**
 * How far to scroll per frame while a finger drags near the top or bottom
 * edge of a box: negative scrolls up, 0 means the finger is clear of both
 * edges. The closer to the edge, the faster.
 */
export function edgeScrollStep(y: number, top: number, bottom: number): number {
  if (bottom - top < EDGE_PX * 2) return 0;
  if (y < top + EDGE_PX) {
    const depth = top + EDGE_PX - Math.max(y, top);
    return -Math.ceil((depth / EDGE_PX) * EDGE_MAX_STEP);
  }
  if (y > bottom - EDGE_PX) {
    const depth = Math.min(y, bottom) - (bottom - EDGE_PX);
    return Math.ceil((depth / EDGE_PX) * EDGE_MAX_STEP);
  }
  return 0;
}
