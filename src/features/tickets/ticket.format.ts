import { DAY_MS, formatDay, formatDuration, formatTime, fromDayKey, startOfDay } from "@/lib/dates";
import type { T } from "@/i18n/translate";
import {
  type TicketDto,
  type TicketEventDto,
  type TicketPriority,
  type TicketStatus,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from "./ticket.types";
import { parseRepeat } from "./repeat";

const isStatus = (v: string | null): v is TicketStatus =>
  (TICKET_STATUSES as readonly (string | null)[]).includes(v);
const isPriority = (v: string | null): v is TicketPriority =>
  (TICKET_PRIORITIES as readonly (string | null)[]).includes(v);

/**
 * Display helpers for tickets. Pure functions, no React, so they are easy to
 * test. The words come from "tickets" in messages/<lang>.json (DB-161).
 */

/** stripe: the coloured edge on cards and rows; urgent work is coral (DB-224). */
export const PRIORITY_STYLE: Record<TicketPriority, { dot: string; pill: string; stripe: string }> =
  {
    URGENT: { dot: "bg-urgent", pill: "bg-urgent-soft text-urgent", stripe: "bg-coral" },
    HIGH: { dot: "bg-high", pill: "bg-high-soft text-high", stripe: "bg-high" },
    MEDIUM: { dot: "bg-medium", pill: "bg-medium-soft text-medium", stripe: "bg-medium" },
    LOW: { dot: "bg-low", pill: "bg-low-soft text-low", stripe: "bg-sage" },
  };

export const STATUS_DOT: Record<TicketStatus, string> = {
  TODO: "border-2 border-faint",
  IN_PROGRESS: "border-2 border-accent bg-accent/40",
  DONE: "bg-medium",
};

/** Lengths offered in the estimate picker, in minutes. */
export const ESTIMATE_OPTIONS = [15, 30, 45, 60, 90, 120, 180, 240, 360, 480] as const;

export const estimateLabel = (minutes: number, locale?: string) => formatDuration(minutes, locale);

export type DueTone = "overdue" | "soon" | "later";

/**
 * How a due date reads in a list: "Due today", "Due tomorrow", "Overdue · Dec 12",
 * "Due Tue, Dec 15". Done tickets are never overdue.
 */
export function dueLabel(
  ticket: Pick<TicketDto, "dueDate" | "status">,
  t: T,
  now: Date = new Date(),
  locale?: string,
): { text: string; tone: DueTone } | null {
  if (!ticket.dueDate) return null;
  const due = fromDayKey(ticket.dueDate);
  const days = Math.round((startOfDay(due).getTime() - startOfDay(now).getTime()) / DAY_MS);
  if (ticket.status !== "DONE" && days < 0)
    return { text: t("tickets.due.overdue", { day: formatDay(due, locale) }), tone: "overdue" };
  if (days === 0) return { text: t("tickets.due.today"), tone: "soon" };
  if (days === 1) return { text: t("tickets.due.tomorrow"), tone: "soon" };
  return { text: t("tickets.due.on", { day: formatDay(due, locale) }), tone: "later" };
}

const PRIORITY_RANK: Record<TicketPriority, number> = { URGENT: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

/**
 * List order inside a status group: overdue and nearest due date first, then
 * the most urgent, then the newest. Tickets with no due date go after dated ones.
 */
export function compareTickets(a: TicketDto, b: TicketDto): number {
  if (a.dueDate !== b.dueDate) {
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;
    return a.dueDate < b.dueDate ? -1 : 1;
  }
  const byPriority = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  if (byPriority !== 0) return byPriority;
  return b.createdAt.localeCompare(a.createdAt);
}

/** Splits tickets into the three status groups, each sorted for the list. */
export function groupByStatus(tickets: TicketDto[]): Record<TicketStatus, TicketDto[]> {
  const groups: Record<TicketStatus, TicketDto[]> = { TODO: [], IN_PROGRESS: [], DONE: [] };
  for (const t of tickets) groups[t.status].push(t);
  for (const list of Object.values(groups)) list.sort(compareTickets);
  return groups;
}

/** "Today", "Tomorrow", "Yesterday" or "Tue, Dec 15". */
export function relativeDay(d: Date, t: T, now: Date = new Date(), locale?: string): string {
  const diff = Math.round((startOfDay(d).getTime() - startOfDay(now).getTime()) / DAY_MS);
  if (diff === 0) return t("dates.today");
  if (diff === 1) return t("dates.tomorrow");
  if (diff === -1) return t("dates.yesterday");
  return formatDay(d, locale);
}

function when(iso: string | null, t: T, now: Date, locale?: string): string {
  if (!iso) return t("tickets.history.noTime");
  const d = new Date(iso);
  return t("tickets.history.when", {
    day: relativeDay(d, t, now, locale),
    time: formatTime(d, locale),
  });
}

const dayText = (key: string | null, t: T, locale?: string) =>
  key ? formatDay(fromDayKey(key), locale) : t("tickets.history.none");

const statusName = (value: string | null, t: T) =>
  isStatus(value) ? t(`tickets.status.${value}`) : (value ?? "");
const priorityName = (value: string | null, t: T) =>
  isPriority(value) ? t(`tickets.priority.${value}`) : (value ?? "");

/** One line of a ticket's history, in plain words. */
export function describeEvent(
  e: TicketEventDto,
  t: T,
  now: Date = new Date(),
  locale?: string,
): string {
  switch (e.type) {
    case "CREATED":
      return t("tickets.history.CREATED");
    case "TITLE_CHANGED":
      return t("tickets.history.TITLE_CHANGED", { from: e.fromValue ?? "" });
    case "STATUS_CHANGED":
      return t("tickets.history.STATUS_CHANGED", { to: statusName(e.toValue, t) });
    case "PRIORITY_CHANGED":
      return t("tickets.history.PRIORITY_CHANGED", {
        from: priorityName(e.fromValue, t),
        to: priorityName(e.toValue, t),
      });
    case "SCHEDULED":
      return t("tickets.history.SCHEDULED", { to: when(e.toValue, t, now, locale) });
    case "RESCHEDULED":
      return t("tickets.history.RESCHEDULED", {
        from: when(e.fromValue, t, now, locale),
        to: when(e.toValue, t, now, locale),
      });
    case "UNSCHEDULED":
      return t("tickets.history.UNSCHEDULED", { from: when(e.fromValue, t, now, locale) });
    case "DURATION_CHANGED":
      return t("tickets.history.DURATION_CHANGED", {
        from: formatDuration(Number(e.fromValue), locale),
        to: formatDuration(Number(e.toValue), locale),
      });
    case "REPEAT_CHANGED":
      if (!e.toValue) return t("tickets.history.REPEAT_STOPPED");
      if (!e.fromValue)
        return t("tickets.history.REPEAT_SET", { to: repeatLabel(e.toValue, t, locale) });
      return t("tickets.history.REPEAT_CHANGED", { to: repeatLabel(e.toValue, t, locale) });
    case "DUE_DATE_CHANGED":
      if (!e.toValue)
        return t("tickets.history.DUE_REMOVED", { from: dayText(e.fromValue, t, locale) });
      if (!e.fromValue) return t("tickets.history.DUE_SET", { to: dayText(e.toValue, t, locale) });
      return t("tickets.history.DUE_CHANGED", {
        from: dayText(e.fromValue, t, locale),
        to: dayText(e.toValue, t, locale),
      });
  }
}

/** "just now", "3m ago", "2h ago", then the date: "Dec 12". */
export function timeAgo(iso: string, t: T, now: Date = new Date(), locale?: string): string {
  const mins = Math.round((now.getTime() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return t("tickets.ago.now");
  if (mins < 60) return t("tickets.ago.minutes", { count: mins });
  const hours = Math.round(mins / 60);
  if (hours < 24) return t("tickets.ago.hours", { count: hours });
  return new Date(iso).toLocaleDateString(locale, { month: "short", day: "numeric" });
}

/** "Moved 3×" for tickets pushed to a later day at least once. */
export function movedLabel(ticket: Pick<TicketDto, "rescheduleCount">, t: T): string | null {
  return ticket.rescheduleCount > 0 ? t("tickets.moved", { count: ticket.rescheduleCount }) : null;
}

/** Weekday name in the reader's language; 0 = Sunday. Jan 4 2026 was a Sunday. */
function weekdayName(weekday: number, locale?: string): string {
  return new Date(Date.UTC(2026, 0, 4 + weekday)).toLocaleDateString(locale, {
    weekday: "long",
    timeZone: "UTC",
  });
}

/**
 * How a repeat rule reads: "Every day", "Every Monday and Wednesday",
 * "Every month on day 15". Unknown text reads as "Repeats".
 */
export function repeatLabel(text: string | null, t: T, locale?: string): string {
  const rule = parseRepeat(text);
  if (!rule) return text ? t("tickets.repeat.chip") : t("tickets.repeat.none");
  switch (rule.kind) {
    case "DAILY":
    case "WEEKDAYS":
      return t(`tickets.repeat.${rule.kind}`);
    case "WEEKLY": {
      // Monday first, Sunday last, as people say it.
      const ordered = [...rule.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
      const days = new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(
        ordered.map((d) => weekdayName(d, locale)),
      );
      return t("tickets.repeat.WEEKLY", { days });
    }
    case "MONTHLY":
      return t("tickets.repeat.MONTHLY", { day: rule.day });
  }
}
