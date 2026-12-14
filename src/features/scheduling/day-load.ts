import { MINUTE } from "@/lib/dates";
import { addDayKey, dayInZone, weekdayOfDayKey, zonedTime } from "@/lib/zoned-time";
import { mergeIntervals, type Interval } from "./slots";
import type { SuggestHours } from "./suggest";

/**
 * How full each coming day is compared with the working day (DB-32).
 * Pure: the caller passes what is busy (planned tickets and, if connected,
 * calendar meetings). Days are the person's own calendar days, in their
 * time zone, so "Thursday" means the same as their working hours.
 */

export interface DayLoad {
  /** YYYY-MM-DD in the person's time zone. */
  day: string;
  /** Minutes of planned work and meetings that fall on this day. */
  plannedMinutes: number;
  /** Working minutes the day offers (0 on a day off). Lunch doesn't count. */
  capacityMinutes: number;
  /** How far planned goes past capacity (0 when it fits). */
  overMinutes: number;
  workDay: boolean;
}

export interface DayLoadInput {
  now: Date;
  timeZone: string;
  hours: SuggestHours;
  busy: Interval[];
  /** How many days to look at, starting today. */
  days: number;
}

export function workMinutes(hours: SuggestHours): number {
  const lunch =
    hours.lunchStartMin !== null && hours.lunchEndMin !== null
      ? hours.lunchEndMin - hours.lunchStartMin
      : 0;
  return Math.max(0, hours.endMin - hours.startMin - lunch);
}

export function dayLoads({ now, timeZone, hours, busy, days }: DayLoadInput): DayLoad[] {
  // Merge first, so a meeting and a ticket at the same time count once.
  const merged = mergeIntervals(busy);
  const today = dayInZone(now, timeZone);
  const result: DayLoad[] = [];

  for (let i = 0; i < days; i++) {
    const day = addDayKey(today, i);
    const start = zonedTime(day, 0, timeZone).getTime();
    const end = zonedTime(addDayKey(day, 1), 0, timeZone).getTime();

    let planned = 0;
    for (const b of merged) {
      const overlap = Math.min(end, b.end.getTime()) - Math.max(start, b.start.getTime());
      if (overlap > 0) planned += overlap;
    }
    const plannedMinutes = Math.round(planned / MINUTE);
    const workDay = hours.days.includes(weekdayOfDayKey(day));
    const capacityMinutes = workDay ? workMinutes(hours) : 0;

    result.push({
      day,
      plannedMinutes,
      capacityMinutes,
      overMinutes: Math.max(0, plannedMinutes - capacityMinutes),
      workDay,
    });
  }
  return result;
}
