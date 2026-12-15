import type { BusyBlockDto, CalendarStatus } from "@/features/calendar/calendar.types";
import type { TicketDto, TicketPriority } from "@/features/tickets/ticket.types";
import type { NoSlotReason } from "./suggest";

export interface SuggestedSlotDto {
  start: string; // ISO
  end: string;
  day: string; // YYYY-MM-DD in the person's time zone
  dayLoad: number; // 0..1: how full that day already was
  afterDue: boolean;
}

export interface SuggestionsDto {
  slots: SuggestedSlotDto[];
  /** Why there are no slots, when there are none. */
  reason: NoSlotReason | null;
  /** Whether calendar meetings were taken into account. */
  calendar: CalendarStatus;
  timeZone: string;
}

export const suggestionsKey = (ticketId: string) => `/api/tickets/${ticketId}/suggestions`;

export interface PlanItemDto {
  ticketId: string;
  key: string;
  title: string;
  priority: TicketPriority;
  dueDate: string | null;
  start: string; // ISO
  end: string;
  day: string; // YYYY-MM-DD in the person's time zone
  afterDue: boolean;
  /** For missed work planned again (DB-201): the earlier time it had. Otherwise null. */
  from: string | null;
}

export interface UnplannedItemDto {
  ticketId: string;
  key: string;
  title: string;
  reason: NoSlotReason;
}

/** "Plan it for me" before it is accepted: nothing has changed yet. */
export interface PlanPreviewDto {
  placed: PlanItemDto[];
  unplaced: UnplannedItemDto[];
  calendar: CalendarStatus;
  timeZone: string;
}

/** What accepting (or taking back) a plan changed. */
export interface PlanResultDto {
  tickets: TicketDto[];
  /** Tickets left alone because they changed since the preview. */
  skipped: string[];
}

export const planKey = (workspaceId: string) => `/api/workspaces/${workspaceId}/plan`;

/** How full one coming day is (DB-32). Minutes, in the person's time zone. */
export interface DayLoadDto {
  day: string; // YYYY-MM-DD
  plannedMinutes: number;
  capacityMinutes: number;
  overMinutes: number;
  workDay: boolean;
}

export interface DayLoadsDto {
  days: DayLoadDto[];
  calendar: CalendarStatus;
  timeZone: string;
}

export const dayLoadsKey = "/api/me/day-loads";

/** What the Today screen gets from the server (DB-33). */
export interface TodayDto {
  /** Today as YYYY-MM-DD in the person's time zone. */
  day: string;
  timeZone: string;
  calendar: CalendarStatus;
  /** Busy times from the calendar that touch today, earliest first. No titles: free/busy only. */
  meetings: BusyBlockDto[];
  /** Today and the next six days. */
  week: DayLoadDto[];
}

export const todayKey = "/api/me/today";
