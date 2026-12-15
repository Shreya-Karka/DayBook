import "server-only";
import { prisma } from "@/server/db/prisma";

/** Data access for the weekly review (DB-201). Read-only. */

/**
 * Tickets the week touched: finished in it, planned in it, due by its end
 * and still open, or moved in it (`movedIds`).
 */
export function findWeekTickets(
  workspaceId: string,
  from: Date,
  to: Date,
  lastDay: Date,
  movedIds: string[],
) {
  return prisma.ticket.findMany({
    where: {
      workspaceId,
      deletedAt: null,
      OR: [
        { completedAt: { gte: from, lt: to } },
        { scheduledStart: { gte: from, lt: to } },
        { status: { not: "DONE" }, dueDate: { lte: lastDay } },
        { id: { in: movedIds } },
      ],
    },
    include: { workspace: { select: { key: true } } },
    take: 500,
  });
}

/** Every change of planned time made during the week, oldest first. */
export function findMoves(workspaceId: string, from: Date, to: Date) {
  return prisma.ticketEvent.findMany({
    where: {
      type: "RESCHEDULED",
      createdAt: { gte: from, lt: to },
      ticket: { workspaceId, deletedAt: null },
    },
    select: { ticketId: true, fromValue: true, toValue: true },
    orderBy: { createdAt: "asc" },
    take: 5000,
  });
}
