import { addDayKey, dayInZone } from "@/lib/zoned-time";
import type { Interval } from "@/features/scheduling/slots";
import { mergeIntervals } from "@/features/scheduling/slots";
import type { MovedTicketDto, OpenTicketDto, ReviewTicketDto } from "./review.types";

/**
 * Pure rules for the weekly review (DB-201): which tickets go in which
 * group. No database, so they are unit tested directly.
 */

export interface ReviewRow extends ReviewTicketDto {
  durationMinutes: number;
}

export interface ReviewInput {
  /** First day of the week, YYYY-MM-DD. */
  week: string;
  timeZone: string;
  now: Date;
  rows: ReviewRow[];
  /** Ticket id -> how many times it was moved in the week. */
  moves: Map<string, number>;
  meetings: Interval[];
  /** The week's start and end as instants. */
  from: Date;
  to: Date;
}

/**
 * Counts, per ticket, the moves to a later day: the same signal as the
 * "moved 3×" count on tickets. Moving within a day, or earlier, is planning
 * and isn't counted.
 */
export function countLaterMoves(
  events: { ticketId: string; fromValue: string | null; toValue: string | null }[],
  timeZone: string,
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const e of events) {
    if (!e.fromValue || !e.toValue) continue;
    const before = new Date(e.fromValue);
    const after = new Date(e.toValue);
    if (Number.isNaN(before.getTime()) || Number.isNaN(after.getTime())) continue;
    if (dayInZone(after, timeZone) > dayInZone(before, timeZone)) {
      counts.set(e.ticketId, (counts.get(e.ticketId) ?? 0) + 1);
    }
  }
  return counts;
}

const PRIORITY_ORDER = { URGENT: 0, HIGH: 1, MEDIUM: 2, LOW: 3 } as const;

const byUrgency = (a: ReviewTicketDto, b: ReviewTicketDto) =>
  PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] || a.key.localeCompare(b.key);

/** True when the instant falls inside [from, to). */
export const inWeek = (iso: string | null, from: Date, to: Date) => {
  if (!iso) return false;
  const t = new Date(iso).getTime();
  return t >= from.getTime() && t < to.getTime();
};

const strip = ({ durationMinutes: _d, ...t }: ReviewRow): ReviewTicketDto => t;

export function buildReview(input: ReviewInput) {
  const { week, timeZone, now, rows, moves, from, to } = input;
  const lastDay = addDayKey(week, 6);
  const today = dayInZone(now, timeZone);

  const finished = rows
    .filter((r) => r.status === "DONE" && inWeek(r.completedAt, from, to))
    .sort((a, b) => (a.completedAt ?? "").localeCompare(b.completedAt ?? ""))
    .map(strip);

  const moved: MovedTicketDto[] = rows
    .filter((r) => (moves.get(r.id) ?? 0) > 0)
    .map((r) => ({ ...strip(r), moves: moves.get(r.id)! }))
    .sort((a, b) => b.moves - a.moves || byUrgency(a, b));

  // Still open: not done, and the week was when it was meant to happen
  // (planned in the week, or due on or before its last day).
  const open: OpenTicketDto[] = rows
    .filter(
      (r) =>
        r.status !== "DONE" &&
        (inWeek(r.scheduledStart, from, to) || (r.dueDate !== null && r.dueDate <= lastDay)),
    )
    .map((r) => ({
      ...strip(r),
      overdue: r.dueDate !== null && r.dueDate < today,
      missed:
        inWeek(r.scheduledStart, from, to) &&
        new Date(r.scheduledStart!).getTime() + r.durationMinutes * 60_000 <= now.getTime(),
    }))
    .sort((a, b) => Number(b.overdue) - Number(a.overdue) || byUrgency(a, b));

  const plannedMinutes = rows
    .filter((r) => inWeek(r.scheduledStart, from, to))
    .reduce((sum, r) => sum + r.durationMinutes, 0);

  return {
    lastDay,
    today,
    finished,
    moved,
    open,
    plannedMinutes,
    meetingMinutes: meetingMinutes(input.meetings, from, to),
  };
}

/** Meeting minutes inside the week, counting overlapping meetings once. */
export function meetingMinutes(meetings: Interval[], from: Date, to: Date): number {
  let total = 0;
  for (const m of mergeIntervals(meetings)) {
    const overlap =
      Math.min(to.getTime(), m.end.getTime()) - Math.max(from.getTime(), m.start.getTime());
    if (overlap > 0) total += overlap;
  }
  return Math.round(total / 60_000);
}

/** Words the summary needs, in the person's language. */
export interface SummaryWords {
  heading: string;
  finished: string;
  moved: string;
  open: string;
  nothing: string;
  movedTimes: (count: number) => string;
  overdue: string;
  hours: string;
}

/**
 * A plain-text summary for a standup or status update. Sections with
 * nothing in them are left out; an empty week gets one line saying so.
 */
export function summaryText(
  review: { finished: ReviewTicketDto[]; moved: MovedTicketDto[]; open: OpenTicketDto[] },
  words: SummaryWords,
): string {
  const line = (t: ReviewTicketDto, extra?: string) =>
    `- ${t.key} ${t.title}${extra ? ` (${extra})` : ""}`;
  const parts = [words.heading];
  if (review.finished.length > 0) {
    parts.push(
      "",
      `${words.finished} (${review.finished.length})`,
      ...review.finished.map((t) => line(t)),
    );
  }
  if (review.moved.length > 0) {
    parts.push(
      "",
      `${words.moved} (${review.moved.length})`,
      ...review.moved.map((t) => line(t, words.movedTimes(t.moves))),
    );
  }
  if (review.open.length > 0) {
    parts.push(
      "",
      `${words.open} (${review.open.length})`,
      ...review.open.map((t) => line(t, t.overdue ? words.overdue : undefined)),
    );
  }
  if (review.finished.length + review.moved.length + review.open.length === 0) {
    parts.push("", words.nothing);
  }
  parts.push("", words.hours);
  return parts.join("\n");
}
