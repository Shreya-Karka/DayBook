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
