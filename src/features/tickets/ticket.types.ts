/**
 * Ticket types shared by the browser and the server. This file must not
 * import Prisma or anything server-only, because client components use it.
 */

export const TICKET_STATUSES = ["TODO", "IN_PROGRESS", "DONE"] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const TICKET_PRIORITIES = ["URGENT", "HIGH", "MEDIUM", "LOW"] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

// Names for statuses and urgencies are in messages/<lang>.json under
// "tickets.status" and "tickets.priority" (DB-161).

export const TICKET_EVENT_TYPES = [
  "CREATED",
  "TITLE_CHANGED",
  "STATUS_CHANGED",
  "PRIORITY_CHANGED",
  "SCHEDULED",
  "RESCHEDULED",
  "UNSCHEDULED",
  "DURATION_CHANGED",
  "DUE_DATE_CHANGED",
  "REPEAT_CHANGED",
] as const;
export type TicketEventType = (typeof TICKET_EVENT_TYPES)[number];

/** What the API returns for a ticket in a list. Dates are ISO strings. */
export interface TicketDto {
  id: string;
  key: string; // e.g. "WRK-12"
  number: number;
  workspaceId: string;
  title: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  scheduledStart: string | null;
  durationMinutes: number;
  /** The day it must be done by, as YYYY-MM-DD, or null. */
  dueDate: string | null;
  rescheduleCount: number;
  completedAt: string | null;
  parentId: string | null;
  /** How the ticket repeats, like DAILY or WEEKLY:1,3 (see repeat.ts), or null. */
  repeat: string | null;
  noteCount: number;
  followUpCount: number;
  followUpDoneCount: number;
  /** Checklist items on this ticket, and how many are ticked (DB-200). */
  checklistTotal: number;
  checklistDone: number;
  createdAt: string;
  updatedAt: string;
}

export interface NoteDto {
  id: string;
  body: string;
  authorName: string | null;
  /** True when the signed-in person wrote it, so they may edit or delete it. */
  mine: boolean;
  createdAt: string;
  editedAt: string | null;
}

export interface TicketEventDto {
  id: string;
  type: TicketEventType;
  fromValue: string | null;
  toValue: string | null;
  actorName: string | null;
  createdAt: string;
}

/** Everything the ticket panel shows. */
export interface TicketDetailDto extends TicketDto {
  notes: NoteDto[];
  events: TicketEventDto[];
  followUps: TicketDto[];
  parent: { id: string; key: string; title: string } | null;
}
