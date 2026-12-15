import { isOverdue } from "@/features/tickets/ticket.rules";
import type { TicketDto } from "@/features/tickets/ticket.types";
import { DAY_MS, fromDayKey, startOfDay } from "@/lib/dates";

/**
 * Gentle warnings so nothing important slips (DB-32). Pure functions, no
 * React and no database, so each rule is easy to test on its own.
 */

/** A ticket moved to a later day this many times is "moved often". */
export const MOVED_OFTEN = 3;

type WarningFields = Pick<
  TicketDto,
  "status" | "priority" | "dueDate" | "scheduledStart" | "durationMinutes" | "rescheduleCount"
>;

/** The due day has passed and the ticket isn't done (the device's own calendar day). */
export function isPastDue(t: Pick<TicketDto, "status" | "dueDate">, now: Date): boolean {
  if (t.status === "DONE" || !t.dueDate) return false;
  const days = (startOfDay(fromDayKey(t.dueDate)).getTime() - startOfDay(now).getTime()) / DAY_MS;
  return Math.round(days) < 0;
}

/** The planned time has ended and the ticket still isn't done. */
export const isPlannedTimePassed = (t: WarningFields, now: Date) => isOverdue(t, now);

/** Urgent, not done, and no time planned for it yet. */
export function needsTime(t: Pick<TicketDto, "status" | "priority" | "scheduledStart">): boolean {
  return t.priority === "URGENT" && t.status !== "DONE" && !t.scheduledStart;
}

/** Pushed to a later day three or more times. Done tickets don't nag. */
export function isMovedOften(t: Pick<TicketDto, "status" | "rescheduleCount">): boolean {
  return t.status !== "DONE" && t.rescheduleCount >= MOVED_OFTEN;
}

/** A busy time from the calendar (only when, never what). */
export interface MeetingBlock {
  start: string;
  end: string;
}

/**
 * The first calendar meeting that overlaps a ticket's planned time (DB-40),
 * or null. Only work still to come counts: done tickets and times already
 * over don't nag. Meetings that only touch the edge (one ends as the other
 * starts) don't clash.
 */
export function meetingClash(
  t: Pick<TicketDto, "status" | "scheduledStart" | "durationMinutes">,
  meetings: MeetingBlock[],
  now: Date,
): MeetingBlock | null {
  if (t.status === "DONE" || !t.scheduledStart) return null;
  const start = new Date(t.scheduledStart).getTime();
  const end = start + t.durationMinutes * 60_000;
  if (end <= now.getTime()) return null;
  return (
    meetings
      .filter((m) => new Date(m.start).getTime() < end && new Date(m.end).getTime() > start)
      .sort((a, b) => a.start.localeCompare(b.start))[0] ?? null
  );
}

export interface Attention<T> {
  /** Due day passed, or planned time passed, and not done. Oldest due first. */
  overdue: T[];
  /** Urgent tickets with no time yet (and not already in `overdue`). */
  needsTime: T[];
  /** Planned work that now overlaps a calendar meeting, soonest first. */
  clashes: { ticket: T; meeting: MeetingBlock }[];
}

/** The tickets the "Needs attention" panel lists. */
export function attentionList<T extends WarningFields & { createdAt: string }>(
  tickets: T[],
  now: Date,
  meetings: MeetingBlock[] = [],
): Attention<T> {
  const overdue = tickets
    .filter((t) => isPastDue(t, now) || isPlannedTimePassed(t, now))
    .sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
  const late = new Set(overdue);
  const urgent = tickets
    .filter((t) => needsTime(t) && !late.has(t))
    .sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"));
  const clashes = tickets
    .filter((t) => !late.has(t))
    .map((ticket) => ({ ticket, meeting: meetingClash(ticket, meetings, now) }))
    .filter((c): c is { ticket: T; meeting: MeetingBlock } => c.meeting !== null)
    .sort((a, b) => (a.ticket.scheduledStart ?? "").localeCompare(b.ticket.scheduledStart ?? ""));
  return { overdue, needsTime: urgent, clashes };
}

// Earliest of the due day and the planned day, so the longest-late comes first.
function sortKey(t: WarningFields & { createdAt: string }): string {
  const keys = [t.dueDate, t.scheduledStart?.slice(0, 10)].filter(Boolean) as string[];
  return keys.sort()[0] ?? t.createdAt;
}
