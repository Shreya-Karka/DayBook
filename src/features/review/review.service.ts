import "server-only";
import { getBusy } from "@/features/calendar/calendar.service";
import { findUserTimeZone } from "@/features/tickets/ticket.repository";
import { formatTicketKey, fromIsoDay, toIsoDay } from "@/features/tickets/ticket.rules";
import { assertMember } from "@/features/workspaces/workspace.service";
import { addDayKey, zonedTime } from "@/lib/zoned-time";
import { buildReview, countLaterMoves } from "./review.rules";
import type { WeekReviewDto } from "./review.types";
import * as repo from "./review.repository";

/**
 * The weekly review (DB-201): one week looked back on, in the person's own
 * time zone. The screen sends the week's first day, so the person's choice
 * of Monday or Sunday is respected without the server guessing it.
 */
export async function getWeekReview(
  userId: string,
  workspaceId: string,
  week: string,
  now: Date = new Date(),
): Promise<WeekReviewDto> {
  await assertMember(userId, workspaceId);
  const timeZone = await findUserTimeZone(userId);
  const from = zonedTime(week, 0, timeZone);
  const to = zonedTime(addDayKey(week, 7), 0, timeZone);

  const moves = countLaterMoves(await repo.findMoves(workspaceId, from, to), timeZone);
  const [tickets, calendar] = await Promise.all([
    repo.findWeekTickets(workspaceId, from, to, fromIsoDay(addDayKey(week, 6))!, [...moves.keys()]),
    getBusy(userId, { from: from.toISOString(), to: to.toISOString() }),
  ]);

  const review = buildReview({
    week,
    timeZone,
    now,
    from,
    to,
    moves,
    meetings: calendar.busy.map((b) => ({ start: new Date(b.start), end: new Date(b.end) })),
    rows: tickets.map((t) => ({
      id: t.id,
      key: formatTicketKey(t.workspace.key, t.number),
      title: t.title,
      priority: t.priority,
      status: t.status,
      dueDate: toIsoDay(t.dueDate),
      scheduledStart: t.scheduledStart?.toISOString() ?? null,
      completedAt: t.completedAt?.toISOString() ?? null,
      durationMinutes: t.durationMinutes,
    })),
  });

  return { week, timeZone, calendar: calendar.status, ...review };
}
