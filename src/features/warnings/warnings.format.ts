import type { DayLoadDto } from "@/features/scheduling/scheduling.types";
import { formatDayWord } from "@/features/scheduling/scheduling.format";
import type { TicketDto } from "@/features/tickets/ticket.types";
import { formatDay, formatDuration, fromDayKey } from "@/lib/dates";
import { zonedTime } from "@/lib/zoned-time";
import { isPastDue } from "./warnings";

/** Words for the warnings (DB-32). Pure, so the wording is tested too. */

/**
 * "Thu, Dec 17: 2h over your workday" or "Sat, Dec 19: 1h 30m planned on a
 * day off". Null when the day fits.
 */
export function dayLoadWarning(
  load: DayLoadDto,
  timeZone: string,
  now: Date = new Date(),
  locale?: string,
): string | null {
  const noon = zonedTime(load.day, 12 * 60, timeZone).toISOString();
  const day = formatDayWord(load.day, noon, timeZone, now, locale);
  if (load.workDay && load.overMinutes > 0)
    return `${day}: ${formatDuration(load.overMinutes)} over your workday`;
  if (!load.workDay && load.plannedMinutes > 0)
    return `${day}: ${formatDuration(load.plannedMinutes)} planned on a day off`;
  return null;
}

/** Why an overdue ticket is listed: "Due Dec 12" or "Planned time passed". */
export function overdueReason(
  t: Pick<TicketDto, "status" | "dueDate">,
  now: Date = new Date(),
): string {
  return isPastDue(t, now) && t.dueDate
    ? `Was due ${formatDay(fromDayKey(t.dueDate))}`
    : "Planned time passed";
}

/** "Moved 4 times", for the hover text on the "Moved often" pill. */
export const movedTimes = (n: number) => `Moved ${n} ${n === 1 ? "time" : "times"}`;
