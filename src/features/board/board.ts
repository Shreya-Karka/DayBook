import { formatDayWord } from "@/features/scheduling/scheduling.format";
import type { T } from "@/i18n/translate";
import { compareTickets } from "@/features/tickets/ticket.format";
import { PRIORITY_RANK } from "@/features/tickets/ticket.rules";
import {
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  type TicketDto,
  type TicketPriority,
  type TicketStatus,
} from "@/features/tickets/ticket.types";
import { dayInZone } from "@/lib/zoned-time";

/**
 * The rules behind the board (DB-34). Pure functions, no React, so the
 * filter, the sort and the keyboard moves are easy to test.
 */

/** "urgency": most urgent first. "due": soonest due date first, no due date last. */
export const BOARD_SORTS = ["urgency", "due"] as const;
export type BoardSort = (typeof BOARD_SORTS)[number];

// Sort names are in messages/<lang>.json under "board.sort".

export interface BoardView {
  /** The urgencies shown. Empty means all of them. */
  priorities: TicketPriority[];
  sort: BoardSort;
}

export const DEFAULT_VIEW: BoardView = { priorities: [], sort: "urgency" };

function byUrgency(a: TicketDto, b: TicketDto): number {
  return (
    PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
    (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") ||
    b.createdAt.localeCompare(a.createdAt)
  );
}

/** The three columns, each filtered and sorted for the chosen view. */
export function boardColumns(
  tickets: TicketDto[],
  view: BoardView,
): Record<TicketStatus, TicketDto[]> {
  const shown = new Set(view.priorities.length ? view.priorities : TICKET_PRIORITIES);
  const columns: Record<TicketStatus, TicketDto[]> = { TODO: [], IN_PROGRESS: [], DONE: [] };
  for (const t of tickets) if (shown.has(t.priority)) columns[t.status].push(t);
  const compare = view.sort === "due" ? compareTickets : byUrgency;
  for (const list of Object.values(columns)) list.sort(compare);
  return columns;
}

/** Turns one urgency on or off in the filter. Turning on all four is the same as "All". */
export function togglePriority(view: BoardView, p: TicketPriority): BoardView {
  const has = view.priorities.includes(p);
  const next = has ? view.priorities.filter((x) => x !== p) : [...view.priorities, p];
  const ordered = TICKET_PRIORITIES.filter((x) => next.includes(x));
  return { ...view, priorities: ordered.length === TICKET_PRIORITIES.length ? [] : ordered };
}

/** How many tickets the filter hides. */
export function hiddenCount(tickets: TicketDto[], view: BoardView): number {
  if (!view.priorities.length) return 0;
  return tickets.filter((t) => !view.priorities.includes(t.priority)).length;
}

/**
 * The column next to a status, for keyboard moves: -1 is left, +1 is right.
 * Null at either edge, so a card never wraps around.
 */
export function neighbourStatus(status: TicketStatus, step: -1 | 1): TicketStatus | null {
  const i = TICKET_STATUSES.indexOf(status) + step;
  return TICKET_STATUSES[i] ?? null;
}

/** "Today, 3:00 PM" or "Thu, Jan 7, 9:30 AM" for a planned time, in the person's time zone. */
export function plannedLabel(
  scheduledStart: string,
  timeZone: string,
  t: T,
  now: Date = new Date(),
  locale?: string,
): string {
  const day = dayInZone(new Date(scheduledStart), timeZone);
  const time = new Intl.DateTimeFormat(locale, {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(scheduledStart));
  return t("dates.dayTime", {
    day: formatDayWord(day, scheduledStart, timeZone, t, now, locale),
    time,
  });
}
