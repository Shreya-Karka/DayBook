import { addDays, atMinutes, MINUTE, roundUpToStep, startOfDay } from "@/lib/dates";

/**
 * The scheduling engine: pure functions over time intervals. Given what is
 * already busy (calendar meetings + planned tickets) and the user's working
 * hours, it finds open time. No React, no fetch: easy to test and reuse.
 */

export interface Interval {
  start: Date;
  end: Date;
}

export interface WorkHours {
  startMin: number; // minutes after local midnight
  endMin: number;
  days: number[]; // 0 = Sunday ... 6 = Saturday
}

const minutesBetween = (a: Date, b: Date) => (b.getTime() - a.getTime()) / MINUTE;

/** The working window for one local day, or null on a day off. */
export function workWindow(day: Date, hours: WorkHours): Interval | null {
  if (!hours.days.includes(day.getDay())) return null;
  const d = startOfDay(day);
  return { start: atMinutes(d, hours.startMin), end: atMinutes(d, hours.endMin) };
}

/** Sorts and merges overlapping or touching intervals. */
export function mergeIntervals(intervals: Interval[]): Interval[] {
  const sorted = [...intervals]
    .filter((i) => i.end > i.start)
    .sort((a, b) => a.start.getTime() - b.start.getTime());
  const merged: Interval[] = [];
  for (const cur of sorted) {
    const last = merged[merged.length - 1];
    if (last && cur.start <= last.end) {
      if (cur.end > last.end) last.end = cur.end;
    } else {
      merged.push({ start: cur.start, end: cur.end });
    }
  }
  return merged;
}

/** The parts of `window` not covered by any busy interval. */
export function freeIntervals(window: Interval, busy: Interval[]): Interval[] {
  const free: Interval[] = [];
  let cursor = window.start;
  for (const b of mergeIntervals(busy)) {
    if (b.end <= cursor) continue;
    if (b.start >= window.end) break;
    if (b.start > cursor) free.push({ start: cursor, end: b.start });
    if (b.end > cursor) cursor = b.end;
  }
  if (cursor < window.end) free.push({ start: cursor, end: window.end });
  return free;
}

export interface FindSlotsOptions {
  from: Date; // nothing earlier than this is offered (usually "now")
  durationMinutes: number;
  busy: Interval[];
  hours: WorkHours;
  horizonDays?: number;
  limit?: number;
  perDay?: number; // spread suggestions across days instead of five on Monday
  stepMinutes?: number; // start times snap to this grid
}

/** Open time slots long enough for the work, earliest first. */
export function findSlots(opts: FindSlotsOptions): Interval[] {
  const { from, durationMinutes, busy, hours } = opts;
  const horizonDays = opts.horizonDays ?? 14;
  const limit = opts.limit ?? 5;
  const perDay = opts.perDay ?? 2;
  const step = opts.stepMinutes ?? 15;

  const slots: Interval[] = [];
  const earliest = roundUpToStep(from, step);

  for (let i = 0; i < horizonDays && slots.length < limit; i++) {
    const window = workWindow(addDays(startOfDay(from), i), hours);
    if (!window || window.end <= earliest) continue;
    const clamped = { start: window.start < earliest ? earliest : window.start, end: window.end };

    let today = 0;
    for (const gap of freeIntervals(clamped, busy)) {
      const start = roundUpToStep(gap.start, step);
      if (minutesBetween(start, gap.end) >= durationMinutes) {
        slots.push({ start, end: new Date(start.getTime() + durationMinutes * MINUTE) });
        today++;
        if (today >= perDay || slots.length >= limit) break;
      }
    }
  }
  return slots;
}

export interface DayLoad {
  workMinutes: number;
  busyMinutes: number;
  freeMinutes: number;
}

/** How full a working day is. Used for the load bars and "most open day". */
export function dayLoad(day: Date, busy: Interval[], hours: WorkHours): DayLoad {
  const window = workWindow(day, hours);
  if (!window) return { workMinutes: 0, busyMinutes: 0, freeMinutes: 0 };
  const workMinutes = minutesBetween(window.start, window.end);
  const freeMinutes = freeIntervals(window, busy).reduce(
    (sum, f) => sum + minutesBetween(f.start, f.end),
    0,
  );
  return { workMinutes, busyMinutes: workMinutes - freeMinutes, freeMinutes };
}

export interface PlanItem {
  id: string;
  durationMinutes: number;
}

export interface PlanResult {
  placed: { id: string; start: Date }[];
  unplaced: string[];
}

/**
 * Places items into open time one by one, in the order given (callers pass
 * them most urgent first). Each placed item becomes busy for the next one,
 * so nothing overlaps. Greedy on purpose: predictable and easy to explain.
 */
export function autoPlan(
  items: PlanItem[],
  opts: { from: Date; busy: Interval[]; hours: WorkHours; horizonDays?: number },
): PlanResult {
  const busy = [...opts.busy];
  const placed: PlanResult["placed"] = [];
  const unplaced: string[] = [];
  for (const item of items) {
    const [slot] = findSlots({
      from: opts.from,
      durationMinutes: item.durationMinutes,
      busy,
      hours: opts.hours,
      horizonDays: opts.horizonDays,
      limit: 1,
    });
    if (slot) {
      placed.push({ id: item.id, start: slot.start });
      busy.push(slot);
    } else {
      unplaced.push(item.id);
    }
  }
  return { placed, unplaced };
}
