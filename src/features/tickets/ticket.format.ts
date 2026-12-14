import {
  DAY_MS,
  formatDay,
  formatDuration,
  formatRelativeDay,
  formatTime,
  fromDayKey,
  startOfDay,
} from "@/lib/dates";
import {
  PRIORITY_LABEL,
  STATUS_LABEL,
  type TicketDto,
  type TicketEventDto,
  type TicketPriority,
  type TicketStatus,
} from "./ticket.types";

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

function when(iso: string | null, now: Date): string {
  if (!iso) return "no time";
  const d = new Date(iso);
  return `${formatRelativeDay(d, now)} ${formatTime(d)}`;
}

const dayText = (key: string | null) => (key ? formatDay(fromDayKey(key)) : "none");

/** One line of a ticket's history, in plain words. */
export function describeEvent(e: TicketEventDto, now: Date = new Date()): string {
  switch (e.type) {
    case "CREATED":
      return "Created the ticket";
    case "TITLE_CHANGED":
      return `Renamed it from “${e.fromValue ?? ""}”`;
    case "STATUS_CHANGED":
      return `Moved it to ${STATUS_LABEL[e.toValue as TicketStatus] ?? e.toValue}`;
    case "PRIORITY_CHANGED":
      return `Changed urgency from ${PRIORITY_LABEL[e.fromValue as TicketPriority] ?? e.fromValue} to ${PRIORITY_LABEL[e.toValue as TicketPriority] ?? e.toValue}`;
    case "SCHEDULED":
      return `Planned it for ${when(e.toValue, now)}`;
    case "RESCHEDULED":
      return `Moved it from ${when(e.fromValue, now)} to ${when(e.toValue, now)}`;
    case "UNSCHEDULED":
      return `Took it off the plan (was ${when(e.fromValue, now)})`;
    case "DURATION_CHANGED":
      return `Changed the estimate from ${formatDuration(Number(e.fromValue))} to ${formatDuration(Number(e.toValue))}`;
    case "DUE_DATE_CHANGED":
      if (!e.toValue) return `Removed the due date (was ${dayText(e.fromValue)})`;
      if (!e.fromValue) return `Set the due date to ${dayText(e.toValue)}`;
      return `Changed the due date from ${dayText(e.fromValue)} to ${dayText(e.toValue)}`;
  }
}

/** "just now", "3m ago", "2h ago", then the date: "Dec 12". */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const mins = Math.round((now.getTime() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** "Moved 3×" for tickets pushed to a later day at least once. */
export function movedLabel(t: Pick<TicketDto, "rescheduleCount">): string | null {
  return t.rescheduleCount > 0 ? `Moved ${t.rescheduleCount}×` : null;
}
