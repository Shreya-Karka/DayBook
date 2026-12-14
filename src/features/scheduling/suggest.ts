import { MINUTE, roundUpToStep } from "@/lib/dates";
import { addDayKey, dayInZone, weekdayOfDayKey, zonedTime } from "@/lib/zoned-time";
import { freeIntervals, mergeIntervals, type Interval } from "./slots";

/**
 * Suggests good free times for one piece of work (DB-30).
 *
 * Pure function: the caller gathers what is busy (planned tickets and
 * calendar meetings) and the person's settings; this decides. Everything is
 * worked out in the person's own time zone, so it gives the same answer on
 * a UTC server as on their laptop.
 *
 * How the best slots are picked, in plain words:
 * 1. Only working days, inside working hours, never in the lunch break,
 *    never in the past, and never on top of anything busy.
 * 2. If the work has a due date and there is room on or before it, nothing
 *    after the due date is offered.
 * 3. Each day gets a score: how many days away it is, plus a penalty for
 *    how full it already is. Lower is better, so soon and quiet days win.
 * 4. The best day gives the first suggestion, the next best day the second,
 *    and so on, so the choices are spread over different days. A day offers
 *    a second time only when there are not enough good days.
 */

export interface SuggestHours {
  startMin: number; // minutes after local midnight
  endMin: number;
  days: number[]; // 0 = Sunday ... 6 = Saturday
  lunchStartMin: number | null;
  lunchEndMin: number | null;
}

export interface SuggestInput {
  now: Date;
  durationMinutes: number;
  timeZone: string;
  hours: SuggestHours;
  busy: Interval[];
  dueDay?: string | null; // YYYY-MM-DD
  horizonDays?: number;
  limit?: number;
  stepMinutes?: number;
}

export interface SuggestedSlot {
  start: Date;
  end: Date;
  day: string; // YYYY-MM-DD in the person's time zone
  dayLoad: number; // 0..1: how full that day already was
  afterDue: boolean;
}

export type NoSlotReason = "too_long" | "no_free_time";

export interface SuggestResult {
  slots: SuggestedSlot[];
  reason: NoSlotReason | null;
}

export const DEFAULT_HORIZON_DAYS = 14;
export const DEFAULT_SUGGESTIONS = 3;
/** A completely full day counts as if it were this many days further away. */
export const LOAD_WEIGHT = 3;

const minutesBetween = (a: Date, b: Date) => (b.getTime() - a.getTime()) / MINUTE;

interface DayOption {
  day: string;
  index: number;
  load: number;
  afterDue: boolean;
  starts: Date[];
}

function lunchMinutes(h: SuggestHours): number {
  return h.lunchStartMin !== null && h.lunchEndMin !== null ? h.lunchEndMin - h.lunchStartMin : 0;
}

/** The longest single stretch a working day can offer. */
function longestStretch(h: SuggestHours): number {
  if (h.lunchStartMin === null || h.lunchEndMin === null) return h.endMin - h.startMin;
  return Math.max(h.lunchStartMin - h.startMin, h.endMin - h.lunchEndMin);
}

export function suggestSlots(input: SuggestInput): SuggestResult {
  const { now, durationMinutes, timeZone, hours } = input;
  const horizon = input.horizonDays ?? DEFAULT_HORIZON_DAYS;
  const limit = input.limit ?? DEFAULT_SUGGESTIONS;
  const step = input.stepMinutes ?? 15;

  if (durationMinutes > longestStretch(hours)) return { slots: [], reason: "too_long" };

  const earliest = roundUpToStep(now, step);
  const busy = mergeIntervals(input.busy);
  const workMinutes = hours.endMin - hours.startMin - lunchMinutes(hours);
  const today = dayInZone(now, timeZone);

  const options: DayOption[] = [];
  for (let i = 0; i < horizon; i++) {
    const day = addDayKey(today, i);
    if (!hours.days.includes(weekdayOfDayKey(day))) continue;

    const window: Interval = {
      start: zonedTime(day, hours.startMin, timeZone),
      end: zonedTime(day, hours.endMin, timeZone),
    };
    const lunch: Interval[] =
      hours.lunchStartMin !== null && hours.lunchEndMin !== null
        ? [
            {
              start: zonedTime(day, hours.lunchStartMin, timeZone),
              end: zonedTime(day, hours.lunchEndMin, timeZone),
            },
          ]
        : [];
    const dayBusy = [...busy, ...lunch];

    // How full the day is, counted over the whole working day (not only
    // what is left of it), so "today" isn't treated as busy just because
    // the morning has passed.
    const freeAll = freeIntervals(window, dayBusy).reduce(
      (sum, f) => sum + minutesBetween(f.start, f.end),
      0,
    );
    const load = workMinutes > 0 ? Math.min(1, Math.max(0, 1 - freeAll / workMinutes)) : 1;

    if (window.end <= earliest) continue;
    const open: Interval = {
      start: window.start < earliest ? earliest : window.start,
      end: window.end,
    };

    const starts: Date[] = [];
    for (const gap of freeIntervals(open, dayBusy)) {
      const start = roundUpToStep(gap.start, step);
      if (minutesBetween(start, gap.end) >= durationMinutes) starts.push(start);
    }
    if (starts.length === 0) continue;

    const afterDue = input.dueDay ? day > input.dueDay : false;
    options.push({ day, index: i, load, afterDue, starts });
  }

  // Rule 2: when there is room by the due date, offer nothing after it.
  const inTime = options.filter((o) => !o.afterDue);
  const pool = inTime.length > 0 ? inTime : options;

  // Rule 3: soon and quiet days first.
  const ranked = [...pool].sort(
    (a, b) =>
      a.index + a.load * LOAD_WEIGHT - (b.index + b.load * LOAD_WEIGHT) || a.index - b.index,
  );

  // Rule 4: one time per day first, then second times, and so on.
  const slots: SuggestedSlot[] = [];
  for (let round = 0; slots.length < limit; round++) {
    let added = false;
    for (const o of ranked) {
      const start = o.starts[round];
      if (!start) continue;
      slots.push({
        start,
        end: new Date(start.getTime() + durationMinutes * MINUTE),
        day: o.day,
        dayLoad: Math.round(o.load * 100) / 100,
        afterDue: o.afterDue,
      });
      added = true;
      if (slots.length >= limit) break;
    }
    if (!added) break;
  }

  return { slots, reason: slots.length === 0 ? "no_free_time" : null };
}
