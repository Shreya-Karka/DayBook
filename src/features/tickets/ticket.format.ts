import { formatDay, formatDuration, fromDayKey, startOfDay, DAY_MS } from "@/lib/dates";
import type { TicketDto, TicketPriority, TicketStatus } from "./ticket.types";

/** Display helpers for tickets. Pure functions, no React, so they are easy to test. */

export const PRIORITY_STYLE: Record<TicketPriority, { dot: string; pill: string }> = {
  URGENT: { dot: "bg-urgent", pill: "bg-urgent-soft text-urgent" },
  HIGH: { dot: "bg-high", pill: "bg-high-soft text-high" },
  MEDIUM: { dot: "bg-medium", pill: "bg-medium-soft text-medium" },
  LOW: { dot: "bg-low", pill: "bg-low-soft text-low" },
};

export const STATUS_DOT: Record<TicketStatus, string> = {
  TODO: "border-2 border-faint",
  IN_PROGRESS: "border-2 border-accent bg-accent/40",
  DONE: "bg-medium",
};

/** Lengths offered in the estimate picker, in minutes. */
export const ESTIMATE_OPTIONS = [15, 30, 45, 60, 90, 120, 180, 240, 360, 480] as const;

export const estimateLabel = (minutes: number) => formatDuration(minutes);

export type DueTone = "overdue" | "soon" | "later";

/**
 * How a due date reads in a list: "Due today", "Due tomorrow", "Overdue · Dec 12",
 * "Due Tue, Dec 15". Done tickets are never overdue.
 */
export function dueLabel(
  t: Pick<TicketDto, "dueDate" | "status">,
  now: Date = new Date(),
): { text: string; tone: DueTone } | null {
  if (!t.dueDate) return null;
  const due = fromDayKey(t.dueDate);
  const days = Math.round((startOfDay(due).getTime() - startOfDay(now).getTime()) / DAY_MS);
  if (t.status !== "DONE" && days < 0)
    return { text: `Overdue · ${formatDay(due)}`, tone: "overdue" };
  if (days === 0) return { text: "Due today", tone: "soon" };
  if (days === 1) return { text: "Due tomorrow", tone: "soon" };
  return { text: `Due ${formatDay(due)}`, tone: "later" };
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
