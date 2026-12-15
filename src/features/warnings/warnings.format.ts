import type { DayLoadDto } from "@/features/scheduling/scheduling.types";
import { formatDayWord } from "@/features/scheduling/scheduling.format";
import type { TicketDto } from "@/features/tickets/ticket.types";
import { formatDay, formatDuration, formatTime, fromDayKey } from "@/lib/dates";
import { zonedTime } from "@/lib/zoned-time";
import type { T } from "@/i18n/translate";
import { isPastDue, type MeetingBlock } from "./warnings";

/** Words for the warnings (DB-32). Pure, so the wording is tested too. */

/**
 * "Thu, Dec 17: 2h over your workday" or "Sat, Dec 19: 1h 30m planned on a
 * day off". Null when the day fits.
 */
export function dayLoadWarning(
  load: DayLoadDto,
  timeZone: string,
  t: T,
  now: Date = new Date(),
  locale?: string,
): string | null {
  const noon = zonedTime(load.day, 12 * 60, timeZone).toISOString();
  const day = formatDayWord(load.day, noon, timeZone, t, now, locale);
  if (load.workDay && load.overMinutes > 0)
    return t("warnings.overWorkday", { day, duration: formatDuration(load.overMinutes, locale) });
  if (!load.workDay && load.plannedMinutes > 0)
    return t("warnings.dayOff", { day, duration: formatDuration(load.plannedMinutes, locale) });
  return null;
}

/** Why an overdue ticket is listed: "Due Dec 12" or "Planned time passed". */
export function overdueReason(
  ticket: Pick<TicketDto, "status" | "dueDate">,
  t: T,
  now: Date = new Date(),
  locale?: string,
): string {
  return isPastDue(ticket, now) && ticket.dueDate
    ? t("warnings.wasDue", { day: formatDay(fromDayKey(ticket.dueDate), locale) })
    : t("warnings.plannedPassed");
}

/** "Moved 4 times", for the hover text on the "Moved often" pill. */
export const movedTimes = (n: number, t: T) => t("warnings.movedTimes", { count: n });

/** "Meeting Dec 17, 3:00 PM": when the clashing meeting starts (DB-40). */
export const clashNote = (meeting: MeetingBlock, t: T, locale?: string) => {
  const at = new Date(meeting.start);
  return t("warnings.clash", { day: formatDay(at, locale), time: formatTime(at, locale) });
};
