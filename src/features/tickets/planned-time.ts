import { dayInZone, minuteInZone, zonedTime } from "@/lib/zoned-time";
import { hhmmToMinutes, minutesToHHMM } from "@/lib/dates";

/**
 * The "Planned for" field (DB-217): a date box and a time box, read on the
 * person's own clock. These turn a planned instant into what the two boxes
 * show, and back.
 */
export interface PlannedParts {
  /** YYYY-MM-DD, as <input type="date"> uses. */
  day: string;
  /** HH:MM on a 24-hour clock, as <input type="time"> uses. */
  time: string;
}

/** When nothing is typed in the time box yet, a picked day starts here. */
export const DEFAULT_PLAN_TIME = "09:00";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** What the two boxes show for a planned time, or empty boxes for none. */
export function toPlannedParts(scheduledStart: string | null, timeZone: string): PlannedParts {
  if (!scheduledStart) return { day: "", time: "" };
  const at = new Date(scheduledStart);
  if (Number.isNaN(at.getTime())) return { day: "", time: "" };
  return { day: dayInZone(at, timeZone), time: minutesToHHMM(minuteInZone(at, timeZone)) };
}

/**
 * The instant the two boxes mean, as an ISO string for the API. Null when
 * the day is missing or not a real date. An empty time means the default.
 */
export function fromPlannedParts(parts: PlannedParts, timeZone: string): string | null {
  const { day } = parts;
  const time = parts.time || DEFAULT_PLAN_TIME;
  if (!DAY.test(day) || !TIME.test(time)) return null;
  const check = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(check.getTime()) || check.toISOString().slice(0, 10) !== day) return null;
  return zonedTime(day, hhmmToMinutes(time), timeZone).toISOString();
}
