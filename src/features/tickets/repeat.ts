import { addDayKey, dayInZone, minuteInZone, weekdayOfDayKey, zonedTime } from "@/lib/zoned-time";

/**
 * Repeating tickets (DB-199). A rule says on which days a ticket comes back.
 * When a repeating ticket is marked Done, the next copy is created on the
 * next day the rule allows.
 *
 * The rule is stored as short text so it fits in one column and reads well
 * in the database and the API:
 *
 *   DAILY            every day
 *   WEEKDAYS         Monday to Friday
 *   WEEKLY:1,3       every week on these weekdays (0 = Sunday ... 6 = Saturday)
 *   MONTHLY:15       every month on this day; 31 means the last day in short months
 *
 * This file has no server imports, so the browser can use it too.
 */

export type RepeatRule =
  | { kind: "DAILY" }
  | { kind: "WEEKDAYS" }
  | { kind: "WEEKLY"; days: number[] }
  | { kind: "MONTHLY"; day: number };

/** Text form -> rule. Returns null for anything that isn't a valid rule. */
export function parseRepeat(text: string | null | undefined): RepeatRule | null {
  if (!text) return null;
  if (text === "DAILY") return { kind: "DAILY" };
  if (text === "WEEKDAYS") return { kind: "WEEKDAYS" };
  const weekly = /^WEEKLY:([0-6](?:,[0-6]){0,6})$/.exec(text);
  if (weekly) {
    const days = weekly[1]!.split(",").map(Number);
    const unique = [...new Set(days)].sort((a, b) => a - b);
    // The text form is canonical: sorted, no repeats.
    return unique.join(",") === weekly[1] ? { kind: "WEEKLY", days: unique } : null;
  }
  const monthly = /^MONTHLY:([1-9]|[12]\d|3[01])$/.exec(text);
  if (monthly) return { kind: "MONTHLY", day: Number(monthly[1]) };
  return null;
}

/** Rule -> text form. Weekdays are sorted, so one rule has one text. */
export function formatRepeat(rule: RepeatRule): string {
  switch (rule.kind) {
    case "DAILY":
    case "WEEKDAYS":
      return rule.kind;
    case "WEEKLY":
      return `WEEKLY:${[...new Set(rule.days)].sort((a, b) => a - b).join(",")}`;
    case "MONTHLY":
      return `MONTHLY:${rule.day}`;
  }
}

function daysInMonth(day: string): number {
  const [y, m] = day.split("-").map(Number);
  return new Date(Date.UTC(y!, m!, 0)).getUTCDate();
}

/** True when the rule allows this calendar day (YYYY-MM-DD). */
export function repeatsOn(rule: RepeatRule, day: string): boolean {
  const weekday = weekdayOfDayKey(day);
  switch (rule.kind) {
    case "DAILY":
      return true;
    case "WEEKDAYS":
      return weekday >= 1 && weekday <= 5;
    case "WEEKLY":
      return rule.days.includes(weekday);
    case "MONTHLY": {
      // "The 31st" lands on the last day of shorter months.
      const dayOfMonth = Number(day.slice(8, 10));
      return dayOfMonth === Math.min(rule.day, daysInMonth(day));
    }
  }
}

/**
 * The day the next copy goes on: the first day after `after` that the rule
 * allows and that isn't before `notBefore` (today, for the person).
 *
 * Finishing today's daily ticket puts the next one tomorrow. Finishing
 * last Monday's weekly ticket late puts the next one on the coming Monday,
 * not in the past.
 */
export function nextRepeatDay(rule: RepeatRule, after: string, notBefore: string): string {
  const start = after >= notBefore ? addDayKey(after, 1) : notBefore;
  // A monthly rule needs at most 31 days and a weekly one 7; 400 is a safe cap.
  for (let i = 0, day = start; i < 400; i++, day = addDayKey(day, 1)) {
    if (repeatsOn(rule, day)) return day;
  }
  return start;
}

/** What the next copy of a repeating ticket needs to know about the one just done. */
export interface RepeatSource {
  repeat: string | null;
  scheduledStart: Date | null;
  dueDate: Date | null; // midnight UTC of the due day
}

/**
 * When the next copy happens. A planned ticket's copy is planned at the same
 * time of day, in the person's time zone, so 9 AM stays 9 AM across a clock
 * change. A copy gets a due date when the ticket had one, or when it had no
 * date at all, so it still shows up on the right day. Returns null when the
 * ticket doesn't repeat.
 */
export function planRepeatCopy(
  source: RepeatSource,
  now: Date,
  timeZone: string,
): { day: string; scheduledStart: Date | null; dueDay: string | null } | null {
  const rule = parseRepeat(source.repeat);
  if (!rule) return null;
  const today = dayInZone(now, timeZone);
  const anchor = source.scheduledStart
    ? dayInZone(source.scheduledStart, timeZone)
    : source.dueDate
      ? source.dueDate.toISOString().slice(0, 10)
      : today;
  const day = nextRepeatDay(rule, anchor, today);
  const scheduledStart = source.scheduledStart
    ? zonedTime(day, minuteInZone(source.scheduledStart, timeZone), timeZone)
    : null;
  const dueDay = source.dueDate || !source.scheduledStart ? day : null;
  return { day, scheduledStart, dueDay };
}
