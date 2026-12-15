import "server-only";
import { prisma } from "@/server/db/prisma";

/**
 * The person's own planned work in a time range: tickets they created, in
 * any workspace they belong to, that have a time and aren't done or
 * deleted. Used as "busy" when looking for free time.
 *
 * Tickets have no owner field yet, so "their own" means "created by them".
 * When tickets get an assignee, this should follow the assignee instead.
 */
export function findPlannedWork(userId: string, from: Date, to: Date, exceptTicketId?: string) {
  return prisma.ticket.findMany({
    where: {
      createdById: userId,
      deletedAt: null,
      status: { not: "DONE" },
      scheduledStart: { gte: from, lt: to },
      workspace: { members: { some: { userId } } },
      ...(exceptTicketId && { id: { not: exceptTicketId } }),
    },
    select: { scheduledStart: true, durationMinutes: true },
    take: 1000,
  });
}

/** Open work in a workspace that has no time yet: what "Plan it for me" places. */
/**
 * Open work with no time. With `missedBefore`, also open work planned before
 * that moment (an earlier day it wasn't done on), for the weekly review's
 * "plan the open work" (DB-201).
 */
export function findUnplannedTickets(workspaceId: string, take: number, missedBefore?: Date) {
  return prisma.ticket.findMany({
    where: {
      workspaceId,
      deletedAt: null,
      status: { not: "DONE" },
      OR: missedBefore
        ? [{ scheduledStart: null }, { scheduledStart: { lt: missedBefore } }]
        : [{ scheduledStart: null }],
    },
    select: {
      id: true,
      number: true,
      title: true,
      priority: true,
      dueDate: true,
      durationMinutes: true,
      createdAt: true,
      scheduledStart: true,
      workspace: { select: { key: true } },
    },
    orderBy: { createdAt: "asc" },
    take,
  });
}
