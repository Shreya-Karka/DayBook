import { PRIORITY_RANK } from "@/features/tickets/ticket.rules";
import type { TicketPriority } from "@/features/tickets/ticket.types";
import type { Interval } from "./slots";
import { suggestSlots, type NoSlotReason, type SuggestHours } from "./suggest";

/**
 * "Plan it for me" (DB-31): places unplanned work into the coming week.
 *
 * Pure function. It takes the work most urgent first (then the soonest due,
 * then the oldest), asks the same rules that suggest free times (DB-30) for
 * the best time, and treats each placed ticket as busy for the next one, so
 * nothing overlaps. Nothing is saved here: the result is a preview.
 */

export interface PlanCandidate {
  id: string;
  priority: TicketPriority;
  dueDay: string | null; // YYYY-MM-DD
  durationMinutes: number;
  createdAt: Date;
}

export interface PlanContext {
  now: Date;
  timeZone: string;
  hours: SuggestHours;
  busy: Interval[];
  horizonDays?: number;
}

export interface PlannedItem {
  id: string;
  start: Date;
  end: Date;
  afterDue: boolean;
}

export interface UnplannedItem {
  id: string;
  reason: NoSlotReason;
}

export interface PlanResult {
  placed: PlannedItem[];
  unplaced: UnplannedItem[];
}

/** How far ahead "my week" looks. */
export const PLAN_HORIZON_DAYS = 7;

/** Most urgent first, then the soonest due (no due date last), then the oldest. */
export function compareForPlanning(a: PlanCandidate, b: PlanCandidate): number {
  const byPriority = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  if (byPriority !== 0) return byPriority;
  if (a.dueDay !== b.dueDay) {
    if (a.dueDay === null) return 1;
    if (b.dueDay === null) return -1;
    return a.dueDay < b.dueDay ? -1 : 1;
  }
  return a.createdAt.getTime() - b.createdAt.getTime();
}

export function buildPlan(items: PlanCandidate[], ctx: PlanContext): PlanResult {
  const busy = [...ctx.busy];
  const placed: PlannedItem[] = [];
  const unplaced: UnplannedItem[] = [];

  for (const item of [...items].sort(compareForPlanning)) {
    const { slots, reason } = suggestSlots({
      now: ctx.now,
      durationMinutes: item.durationMinutes,
      timeZone: ctx.timeZone,
      hours: ctx.hours,
      busy,
      dueDay: item.dueDay,
      horizonDays: ctx.horizonDays ?? PLAN_HORIZON_DAYS,
      limit: 1,
    });
    const slot = slots[0];
    if (slot) {
      placed.push({ id: item.id, start: slot.start, end: slot.end, afterDue: slot.afterDue });
      busy.push({ start: slot.start, end: slot.end });
    } else {
      unplaced.push({ id: item.id, reason: reason ?? "no_free_time" });
    }
  }

  return { placed, unplaced };
}
