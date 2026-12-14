import type { CalendarStatus } from "@/features/calendar/calendar.types";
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
