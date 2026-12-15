import type { CalendarStatus } from "@/features/calendar/calendar.types";
import type { TicketPriority, TicketStatus } from "@/features/tickets/ticket.types";

/** One ticket as the weekly review shows it (DB-201). */
export interface ReviewTicketDto {
  id: string;
  key: string;
  title: string;
  priority: TicketPriority;
  status: TicketStatus;
  /** YYYY-MM-DD, or null. */
  dueDate: string | null;
  scheduledStart: string | null;
  completedAt: string | null;
}

export interface MovedTicketDto extends ReviewTicketDto {
  /** How many times its planned time moved during the week. */
  moves: number;
}

export interface OpenTicketDto extends ReviewTicketDto {
  /** Its due day has passed (as of today) and it isn't done. */
  overdue: boolean;
  /** It was planned during the week and that time has passed. */
  missed: boolean;
}

/** One week looked back on, in the person's time zone. */
export interface WeekReviewDto {
  /** First day of the week, YYYY-MM-DD. */
  week: string;
  /** Last day of the week, YYYY-MM-DD. */
  lastDay: string;
  /** Today in the person's time zone, so the screen knows which week is current. */
  today: string;
  timeZone: string;
  finished: ReviewTicketDto[];
  moved: MovedTicketDto[];
  open: OpenTicketDto[];
  /** Minutes of tickets planned to start in the week. */
  plannedMinutes: number;
  /** Minutes of calendar meetings in the week (0 when no calendar is connected). */
  meetingMinutes: number;
  calendar: CalendarStatus;
}

export const reviewKey = (workspaceId: string, week: string) =>
  `/api/workspaces/${workspaceId}/review?week=${week}`;
