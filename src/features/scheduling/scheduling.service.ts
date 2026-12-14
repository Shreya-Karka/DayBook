import "server-only";
import { DAY_MS, MINUTE } from "@/lib/dates";
import { NotFoundError } from "@/server/http/errors";
import { getBusy } from "@/features/calendar/calendar.service";
import { getSettings } from "@/features/settings/settings.service";
import { findTicketForUser } from "@/features/tickets/ticket.repository";
import { toIsoDay } from "@/features/tickets/ticket.rules";
import type { Interval } from "./slots";
import { DEFAULT_HORIZON_DAYS, suggestSlots } from "./suggest";
import type { SuggestionsDto } from "./scheduling.types";
import * as repo from "./scheduling.repository";

/**
 * Good free times for one ticket (DB-30). Gathers what is busy (the
 * person's planned tickets and, if connected, their calendar), then lets the
 * pure rules in suggest.ts choose. A calendar problem never blocks this: the
 * answer says whether meetings were included.
 */
export async function suggestForTicket(
  userId: string,
  ticketId: string,
  now: Date = new Date(),
): Promise<SuggestionsDto> {
  const ticket = await findTicketForUser(ticketId, userId);
  if (!ticket) throw new NotFoundError("Ticket");

  const settings = await getSettings(userId);
  // Look a day back too, so work that started yesterday evening and runs
  // into today still counts as busy.
  const from = new Date(now.getTime() - DAY_MS);
  const to = new Date(now.getTime() + (DEFAULT_HORIZON_DAYS + 1) * DAY_MS);

  const [planned, calendar] = await Promise.all([
    repo.findPlannedWork(userId, from, to, ticket.id),
    getBusy(userId, { from: now.toISOString(), to: to.toISOString() }),
  ]);

  const busy: Interval[] = [
    ...planned.flatMap((t) =>
      t.scheduledStart
        ? [
            {
              start: t.scheduledStart,
              end: new Date(t.scheduledStart.getTime() + t.durationMinutes * MINUTE),
            },
          ]
        : [],
    ),
    ...calendar.busy.map((b) => ({ start: new Date(b.start), end: new Date(b.end) })),
  ];

  const result = suggestSlots({
    now,
    durationMinutes: ticket.durationMinutes,
    timeZone: settings.timeZone,
    hours: {
      startMin: settings.workdayStartMin,
      endMin: settings.workdayEndMin,
      days: settings.workDays,
      lunchStartMin: settings.lunchStartMin,
      lunchEndMin: settings.lunchEndMin,
    },
    busy,
    dueDay: toIsoDay(ticket.dueDate),
  });

  return {
    slots: result.slots.map((s) => ({
      start: s.start.toISOString(),
      end: s.end.toISOString(),
      day: s.day,
      dayLoad: s.dayLoad,
      afterDue: s.afterDue,
    })),
    reason: result.reason,
    calendar: calendar.status,
    timeZone: settings.timeZone,
  };
}
