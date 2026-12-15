/**
 * Least-privilege Google scope: free/busy only. The app learns *when* the
 * user is busy, never meeting titles, guests or descriptions.
 */
export const GOOGLE_FREEBUSY_SCOPE = "https://www.googleapis.com/auth/calendar.freebusy";

export type CalendarStatus =
  | "connected" // busy times were read
  | "not_connected" // the user hasn't granted calendar access yet
  | "reconnect_needed" // access was revoked or expired for good
  | "unavailable"; // Google didn't answer; try again later

export interface BusyBlockDto {
  start: string; // ISO
  end: string;
}

export interface BusyResponseDto {
  status: CalendarStatus;
  busy: BusyBlockDto[];
}

/** Busy times are read again this often while a screen is open (DB-39). */
export const CALENDAR_REFRESH_MS = 5 * 60_000;

/** GET /api/calendar/status: is the calendar connected, and can it be? */
export interface CalendarConnectionDto {
  state: "connected" | "not_connected" | "reconnect_needed";
  /** False when Google sign-in isn't set up on this site, so Connect can't work. */
  canConnect: boolean;
}

export const calendarStatusKey = "/api/calendar/status";
