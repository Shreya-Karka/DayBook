import "server-only";
import { getBusy } from "@/features/calendar/calendar.service";
import { findUserTimeZone } from "@/features/tickets/ticket.repository";
import { formatTicketKey, fromIsoDay, toIsoDay } from "@/features/tickets/ticket.rules";
import { assertMember } from "@/features/workspaces/workspace.service";
import { addDayKey, zonedTime } from "@/lib/zoned-time";
import { buildReview, countLaterMoves, type ReviewRow } from "./review.rules";
import type { WeekReviewDto } from "./review.types";
import * as repo from "./review.repository";

/**
 * The tickets one week touched and how often each moved, in the person's
 * time zone. Shared by the weekly review (DB-201) and Insights (DB-226), so
 * both screens count the same work.
 */
export async function loadWeek(workspaceId: string, week: string, timeZone: string) {
  const from = zonedTime(week, 0, timeZone);
  const to = zonedTime(addDayKey(week, 7), 0, timeZone);
  const moves = countLaterMoves(await repo.findMoves(workspaceId, from, to), timeZone);
  const tickets = await repo.findWeekTickets(
    workspaceId,
    from,
    to,
    fromIsoDay(addDayKey(week, 6))!,
    [...moves.keys()],
  );
  const rows: ReviewRow[] = tickets.map((t) => ({
    id: t.id,
    key: formatTicketKey(t.workspace.key, t.number),
    title: t.title,
    priority: t.priority,
    status: t.status,
    dueDate: toIsoDay(t.dueDate),
    scheduledStart: t.scheduledStart?.toISOString() ?? null,
    completedAt: t.completedAt?.toISOString() ?? null,
    durationMinutes: t.durationMinutes,
  }));
  return { from, to, moves, rows };
}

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
  const [{ from, to, moves, rows }, calendar] = await Promise.all([
    loadWeek(workspaceId, week, timeZone),
    getBusy(userId, {
      from: zonedTime(week, 0, timeZone).toISOString(),
      to: zonedTime(addDayKey(week, 7), 0, timeZone).toISOString(),
    }),
  ]);

  const review = buildReview({
    week,
    timeZone,
    now,
    from,
    to,
    moves,
    meetings: calendar.busy.map((b) => ({ start: new Date(b.start), end: new Date(b.end) })),
    rows,
  });

  return { week, timeZone, calendar: calendar.status, ...review };
}
