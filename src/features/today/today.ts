import type { DayLoadDto } from "@/features/scheduling/scheduling.types";
import { compareByUrgency } from "@/features/tickets/ticket.rules";
import type { TicketDto } from "@/features/tickets/ticket.types";
import { attentionList, isMovedOften } from "@/features/warnings/warnings";
import { MINUTE } from "@/lib/dates";
import { addDayKey, zonedTime } from "@/lib/zoned-time";
import type { T } from "@/i18n/translate";

/**
 * The rules behind the Today screen (DB-33). Pure functions, no React and no
 * database, so "what counts as today" is easy to test. "Today" is always the
 * person's own day in their chosen time zone, not the device's.
 */

export type TodayRow =
  | { kind: "ticket"; start: string; end: string; ticket: TicketDto }
  | { kind: "meeting"; start: string; end: string };

interface Span {
  start: string;
  end: string;
}

/** Start and end of a day (YYYY-MM-DD) in a time zone, as instants. */
export function dayBounds(day: string, timeZone: string): { start: Date; end: Date } {
  return { start: zonedTime(day, 0, timeZone), end: zonedTime(addDayKey(day, 1), 0, timeZone) };
}

const overlaps = (span: Span, from: number, to: number) =>
  new Date(span.end).getTime() > from && new Date(span.start).getTime() < to;

/**
 * Today's timeline: planned tickets (done ones too, so progress shows) and
 * calendar meetings that touch the day, earliest first. Work that started
 * last night and runs past midnight counts.
 */
export function todayRows(
  tickets: TicketDto[],
  meetings: Span[],
  day: string,
  timeZone: string,
): TodayRow[] {
  const { start, end } = dayBounds(day, timeZone);
  const from = start.getTime();
  const to = end.getTime();

  const ticketRows: TodayRow[] = tickets.flatMap((t) => {
    if (!t.scheduledStart) return [];
    const span = {
      start: t.scheduledStart,
      end: new Date(
        new Date(t.scheduledStart).getTime() + t.durationMinutes * MINUTE,
      ).toISOString(),
    };
    return overlaps(span, from, to) ? [{ kind: "ticket" as const, ...span, ticket: t }] : [];
  });
  const meetingRows: TodayRow[] = meetings
    .filter((m) => overlaps(m, from, to))
    .map((m) => ({ kind: "meeting" as const, start: m.start, end: m.end }));

  // Earliest first; at the same minute, the meeting first (it can't move).
  return [...ticketRows, ...meetingRows].sort(
    (a, b) =>
      a.start.localeCompare(b.start) || (a.kind === b.kind ? 0 : a.kind === "meeting" ? -1 : 1),
  );
}

/** How many of today's planned tickets there are and how many are done. */
export function progress(rows: TodayRow[]): { planned: number; done: number } {
  const tickets = rows.filter((r) => r.kind === "ticket");
  return {
    planned: tickets.length,
    done: tickets.filter((r) => r.ticket.status === "DONE").length,
  };
}

/** True while a ticket's planned time is running and it isn't done. */
export function isHappeningNow(row: TodayRow, now: Date): boolean {
  if (row.kind !== "ticket" || row.ticket.status === "DONE") return false;
  const t = now.getTime();
  return new Date(row.start).getTime() <= t && t < new Date(row.end).getTime();
}

/** "Needs a time": urgent and high-urgency open work with no time planned, most urgent first. */
export function needsATime(tickets: TicketDto[]): TicketDto[] {
  return tickets
    .filter(
      (t) =>
        t.status !== "DONE" &&
        !t.scheduledStart &&
        (t.priority === "URGENT" || t.priority === "HIGH"),
    )
    .sort(
      (a, b) => compareByUrgency(a, b) || (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"),
    );
}

export interface Decisions {
  /** Past its due day or its planned time, and not done. */
  overdue: TicketDto[];
  /** Pushed to a later day three or more times (and not already overdue). */
  movedOften: TicketDto[];
}

/** "Needs a decision": work that is late or keeps being put off. */
export function needsADecision(tickets: TicketDto[], now: Date): Decisions {
  const { overdue } = attentionList(tickets, now);
  const late = new Set(overdue.map((t) => t.id));
  const movedOften = tickets
    .filter((t) => isMovedOften(t) && !late.has(t.id))
    .sort((a, b) => b.rescheduleCount - a.rescheduleCount);
  return { overdue, movedOften };
}

/** "Good morning", "Good afternoon" or "Good evening" by the clock in the person's time zone. */
export function greeting(now: Date, timeZone: string, t: T, name?: string | null): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", hourCycle: "h23" }).format(now),
  );
  const part = hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
  const first = name?.trim().split(/\s+/)[0];
  return first ? t(`today.greeting.${part}Name`, { name: first }) : t(`today.greeting.${part}`);
}

/** Planned time as a share of the working day, 0 to 100 (capped), or null on a day off. */
export function loadPercent(
  load: Pick<DayLoadDto, "plannedMinutes" | "capacityMinutes">,
): number | null {
  if (load.capacityMinutes <= 0) return null;
  return Math.min(100, Math.round((load.plannedMinutes / load.capacityMinutes) * 100));
}

/** The working day with the most free time this week (the earliest on a tie), or null. */
export function mostOpenDay(week: DayLoadDto[]): string | null {
  let best: DayLoadDto | null = null;
  for (const d of week) {
    if (!d.workDay || d.capacityMinutes <= 0) continue;
    const free = d.capacityMinutes - d.plannedMinutes;
    if (!best || free > best.capacityMinutes - best.plannedMinutes) best = d;
  }
  return best && best.capacityMinutes - best.plannedMinutes > 0 ? best.day : null;
}

/** "Mon", "Tue" for a day key, or "Today". */
export function weekdayWord(
  day: string,
  today: string,
  timeZone: string,
  t: T,
  locale?: string,
): string {
  if (day === today) return t("dates.today");
  return new Intl.DateTimeFormat(locale, { timeZone, weekday: "short" }).format(
    zonedTime(day, 12 * 60, timeZone),
  );
}
