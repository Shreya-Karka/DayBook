import type { TicketPriority } from "@/features/tickets/ticket.types";
import type { MovedTicketDto } from "@/features/review/review.types";

/** One week's numbers on the Insights screen (DB-226). */
export interface WeekInsightsDto {
  /** First day of the week, YYYY-MM-DD. */
  week: string;
  /** Last day of the week, YYYY-MM-DD. */
  lastDay: string;
  /** Minutes of tickets planned to start in the week (the same number as the Review screen). */
  plannedMinutes: number;
  /** The part of those planned minutes whose ticket is now done. */
  doneMinutes: number;
  /** Planned minutes split by priority, most urgent first. Tickets have no labels yet, so priority is the split. */
  byPriority: { priority: TicketPriority; minutes: number }[];
  /** How many tickets were moved to a later day two times or more. */
  movedTwiceOrMore: number;
  /** The most-moved tickets (two moves or more), most moved first, at most five. */
  mostMoved: MovedTicketDto[];
}

/** The chosen week next to the week before it. */
export interface InsightsDto {
  timeZone: string;
  current: WeekInsightsDto;
  previous: WeekInsightsDto;
}

export const insightsKey = (workspaceId: string, week: string) =>
  `/api/workspaces/${workspaceId}/insights?week=${week}`;
