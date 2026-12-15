import { addDayKey } from "@/lib/zoned-time";
import type { TicketPriority } from "@/features/tickets/ticket.types";
import { inWeek, type ReviewRow } from "@/features/review/review.rules";
import type { MovedTicketDto } from "@/features/review/review.types";
import type { WeekInsightsDto } from "./insights.types";

/**
 * Pure rules for Insights (DB-226): where a week's planned time went. They
 * use the same "planned in the week" test as the weekly review, so the
 * planned hours match the Review screen.
 */

export interface InsightsInput {
  /** First day of the week, YYYY-MM-DD. */
  week: string;
  rows: ReviewRow[];
  /** Ticket id -> how many times it was moved to a later day in the week. */
  moves: Map<string, number>;
  from: Date;
  to: Date;
}

const PRIORITIES: TicketPriority[] = ["URGENT", "HIGH", "MEDIUM", "LOW"];

/** A ticket moved this many times or more is worth splitting or dropping. */
export const OFTEN_MOVED = 2;
const MOST_MOVED_LIMIT = 5;

export function buildWeekInsights({ week, rows, moves, from, to }: InsightsInput): WeekInsightsDto {
  const planned = rows.filter((r) => inWeek(r.scheduledStart, from, to));
  const sum = (list: ReviewRow[]) => list.reduce((total, r) => total + r.durationMinutes, 0);

  const often: MovedTicketDto[] = rows
    .filter((r) => (moves.get(r.id) ?? 0) >= OFTEN_MOVED)
    .map(({ durationMinutes: _d, ...t }) => ({ ...t, moves: moves.get(t.id)! }))
    .sort(
      (a, b) =>
        b.moves - a.moves ||
        PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) ||
        a.key.localeCompare(b.key),
    );

  return {
    week,
    lastDay: addDayKey(week, 6),
    plannedMinutes: sum(planned),
    doneMinutes: sum(planned.filter((r) => r.status === "DONE")),
    byPriority: PRIORITIES.map((priority) => ({
      priority,
      minutes: sum(planned.filter((r) => r.priority === priority)),
    })).filter((p) => p.minutes > 0),
    movedTwiceOrMore: often.length,
    mostMoved: often.slice(0, MOST_MOVED_LIMIT),
  };
}

/**
 * The change from last week, as a whole percentage, or null when last week
 * had nothing to compare with.
 */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}
