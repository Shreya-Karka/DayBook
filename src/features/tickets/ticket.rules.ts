import type { TicketEventType, TicketPriority, TicketStatus } from "./ticket.types";
import type { UpdateTicketInput } from "./ticket.schemas";

/**
 * Pure business rules for tickets. Nothing here touches the database, which
 * is what makes these rules easy to unit test (see ticket.rules.test.ts).
 */

export const PRIORITY_RANK: Record<TicketPriority, number> = {
  URGENT: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
};

export function formatTicketKey(workspaceKey: string, number: number): string {
  return `${workspaceKey}-${number}`;
}

/** Most urgent first; among equals, the one scheduled sooner first. */
export function compareByUrgency(
  a: { priority: TicketPriority; scheduledStart: string | null; createdAt: string },
  b: { priority: TicketPriority; scheduledStart: string | null; createdAt: string },
): number {
  const byPriority = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  if (byPriority !== 0) return byPriority;
  if (a.scheduledStart && b.scheduledStart) return a.scheduledStart.localeCompare(b.scheduledStart);
  if (a.scheduledStart) return -1;
  if (b.scheduledStart) return 1;
  return a.createdAt.localeCompare(b.createdAt);
}

/** A ticket is overdue when its time block has ended and it isn't done. */
export function isOverdue(
  t: { status: TicketStatus; scheduledStart: string | null; durationMinutes: number },
  now: Date,
): boolean {
  if (t.status === "DONE" || !t.scheduledStart) return false;
  const end = new Date(t.scheduledStart).getTime() + t.durationMinutes * 60_000;
  return end < now.getTime();
}

/** The fields of a stored ticket that an update can change. */
export interface TicketState {
  title: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  scheduledStart: Date | null;
  durationMinutes: number;
  rescheduleCount: number;
  completedAt: Date | null;
  dueDate: Date | null;
}

/** A due date as the API shows it: YYYY-MM-DD (stored as midnight UTC). */
export function toIsoDay(d: Date | null): string | null {
  return d ? d.toISOString().slice(0, 10) : null;
}

export function fromIsoDay(v: string | null): Date | null {
  return v ? new Date(`${v}T00:00:00.000Z`) : null;
}

/**
 * The calendar day an instant falls on for someone in `timeZone`, as
 * YYYY-MM-DD. Unknown zones fall back to UTC so a bad setting never breaks a save.
 */
export function dayInZone(instant: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(instant);
  } catch {
    return instant.toISOString().slice(0, 10);
  }
}

export interface PlannedEvent {
  type: TicketEventType;
  fromValue: string | null;
  toValue: string | null;
}

export interface UpdatePlan {
  changes: Partial<TicketState>;
  events: PlannedEvent[];
}

/**
 * Works out what an update really changes and which history events it
 * produces. Fields sent with the same value as before are ignored, so a
 * client that resends the whole ticket does not create noise in the history.
 */
export function planTicketUpdate(
  before: TicketState,
  input: UpdateTicketInput,
  now: Date,
  /** The person's time zone, used to tell whether a move lands on a later day. */
  timeZone = "UTC",
): UpdatePlan {
  const changes: Partial<TicketState> = {};
  const events: PlannedEvent[] = [];

  if (input.title !== undefined && input.title !== before.title) {
    changes.title = input.title;
    events.push({ type: "TITLE_CHANGED", fromValue: before.title, toValue: input.title });
  }

  if (input.description !== undefined && input.description !== before.description) {
    // Description edits are frequent and small; they are not logged as events.
    changes.description = input.description;
  }

  if (input.priority !== undefined && input.priority !== before.priority) {
    changes.priority = input.priority;
    events.push({ type: "PRIORITY_CHANGED", fromValue: before.priority, toValue: input.priority });
  }

  if (input.status !== undefined && input.status !== before.status) {
    changes.status = input.status;
    // completedAt records when work was finished, and is cleared if reopened.
    changes.completedAt = input.status === "DONE" ? now : null;
    events.push({ type: "STATUS_CHANGED", fromValue: before.status, toValue: input.status });
  }

  if (input.durationMinutes !== undefined && input.durationMinutes !== before.durationMinutes) {
    changes.durationMinutes = input.durationMinutes;
    events.push({
      type: "DURATION_CHANGED",
      fromValue: String(before.durationMinutes),
      toValue: String(input.durationMinutes),
    });
  }

  if (input.dueDate !== undefined) {
    const prev = toIsoDay(before.dueDate);
    if (input.dueDate !== prev) {
      changes.dueDate = fromIsoDay(input.dueDate);
      events.push({ type: "DUE_DATE_CHANGED", fromValue: prev, toValue: input.dueDate });
    }
  }

  if (input.scheduledStart !== undefined) {
    const next = input.scheduledStart === null ? null : new Date(input.scheduledStart);
    const prev = before.scheduledStart;
    const same = (prev?.getTime() ?? null) === (next?.getTime() ?? null);

    if (!same) {
      changes.scheduledStart = next;
      const fromValue = prev?.toISOString() ?? null;
      const toValue = next?.toISOString() ?? null;
      if (prev && next) {
        // Pushing work to a later day is the signal the product tracks:
        // "moved 3×". Moving it within the same day, or earlier, is planning,
        // so it is recorded in the history but not counted.
        if (dayInZone(next, timeZone) > dayInZone(prev, timeZone)) {
          changes.rescheduleCount = before.rescheduleCount + 1;
        }
        events.push({ type: "RESCHEDULED", fromValue, toValue });
      } else if (next) {
        events.push({ type: "SCHEDULED", fromValue, toValue });
      } else {
        events.push({ type: "UNSCHEDULED", fromValue, toValue });
      }
    }
  }

  return { changes, events };
}
