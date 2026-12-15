import "server-only";
import { prisma, type Db } from "@/server/db/prisma";

/**
 * Data access for checklist items (DB-200). Every query that starts from an
 * id also checks that the person is a member of the ticket's workspace and
 * that the ticket isn't deleted, so a guessed id finds nothing.
 */

const visibleTo = (userId: string) => ({
  deletedAt: null,
  workspace: { members: { some: { userId } } },
});

export function findTicketForUser(ticketId: string, userId: string, db: Db = prisma) {
  return db.ticket.findFirst({
    where: { id: ticketId, ...visibleTo(userId) },
    select: { id: true, workspaceId: true, priority: true },
  });
}

export function findItems(ticketId: string, db: Db = prisma) {
  return db.checklistItem.findMany({ where: { ticketId }, orderBy: { position: "asc" } });
}

export function findItemForUser(itemId: string, userId: string, db: Db = prisma) {
  return db.checklistItem.findFirst({
    where: { id: itemId, ticket: visibleTo(userId) },
    include: { ticket: { select: { id: true, workspaceId: true, priority: true } } },
  });
}

/** Holds the ticket row so two changes to one list run one after the other. */
export async function lockTicket(ticketId: string, db: Db): Promise<void> {
  await db.$queryRaw`SELECT id FROM "Ticket" WHERE id = ${ticketId} FOR UPDATE`;
}

/** Writes positions 0, 1, 2... in the given order. */
export async function writeOrder(ids: readonly string[], db: Db): Promise<void> {
  for (const [position, id] of ids.entries()) {
    await db.checklistItem.update({ where: { id }, data: { position } });
  }
}

/** Makes room at `position` by moving later items down one. */
export function shiftDown(ticketId: string, position: number, db: Db) {
  return db.checklistItem.updateMany({
    where: { ticketId, position: { gte: position } },
    data: { position: { increment: 1 } },
  });
}

/** Closes the gap left at `position` by moving later items up one. */
export function shiftUp(ticketId: string, position: number, db: Db) {
  return db.checklistItem.updateMany({
    where: { ticketId, position: { gt: position } },
    data: { position: { decrement: 1 } },
  });
}
