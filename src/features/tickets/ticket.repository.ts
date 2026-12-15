import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma, type Db } from "@/server/db/prisma";
import type { PlannedEvent, TicketState } from "./ticket.rules";
import type { TicketDetailRow, TicketRow } from "./ticket.mapper";

/**
 * Data access for tickets. Every read that starts from a ticket id also
 * filters by "the user is a member of the ticket's workspace", so a guessed
 * id from another account simply finds nothing.
 */

const listInclude = {
  workspace: { select: { key: true } },
  followUps: { where: { deletedAt: null }, select: { status: true } },
  _count: { select: { notes: true } },
  checklist: { select: { done: true } },
} satisfies Prisma.TicketInclude;

const MAX_LIST = 500;
const RECENT_DONE_DAYS = 14;

export function findActiveTickets(workspaceId: string, now: Date): Promise<TicketRow[]> {
  const doneSince = new Date(now.getTime() - RECENT_DONE_DAYS * 86_400_000);
  return prisma.ticket.findMany({
    where: {
      workspaceId,
      deletedAt: null,
      OR: [{ status: { not: "DONE" } }, { completedAt: { gte: doneSince } }],
    },
    include: listInclude,
    orderBy: { createdAt: "desc" },
    take: MAX_LIST,
  });
}

export function findTicketsScheduledBetween(
  workspaceId: string,
  from: Date,
  to: Date,
): Promise<TicketRow[]> {
  return prisma.ticket.findMany({
    where: { workspaceId, deletedAt: null, scheduledStart: { gte: from, lt: to } },
    include: listInclude,
    orderBy: { scheduledStart: "asc" },
    take: MAX_LIST,
  });
}

/** Finds a ticket only if `userId` may see it. */
export function findTicketForUser(ticketId: string, userId: string, db: Db = prisma) {
  return db.ticket.findFirst({
    where: { id: ticketId, deletedAt: null, workspace: { members: { some: { userId } } } },
    include: listInclude,
  });
}

/** Finds a deleted ticket that `userId` may restore. */
export function findDeletedTicketForUser(ticketId: string, userId: string) {
  return prisma.ticket.findFirst({
    where: { id: ticketId, deletedAt: { not: null }, workspace: { members: { some: { userId } } } },
  });
}

export async function findTicketDetailForUser(
  ticketId: string,
  userId: string,
): Promise<TicketDetailRow | null> {
  const row = await prisma.ticket.findFirst({
    where: { id: ticketId, deletedAt: null, workspace: { members: { some: { userId } } } },
    include: {
      ...listInclude,
      notes: { include: { author: { select: { name: true } } }, orderBy: { createdAt: "desc" } },
      events: {
        include: { actor: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: 100,
      },
      parent: { include: { workspace: { select: { key: true } } } },
    },
  });
  if (!row) return null;
  const followUpRows = await prisma.ticket.findMany({
    where: { parentId: row.id, deletedAt: null },
    include: listInclude,
    orderBy: { createdAt: "asc" },
  });
  return { ...row, followUpRows };
}

/** The person's time zone setting, used to decide what "a later day" means. */
export async function findUserTimeZone(userId: string, db: Db = prisma): Promise<string> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { timeZone: true } });
  return user?.timeZone ?? "UTC";
}

/**
 * Holds the ticket's row until the transaction ends, so two requests that
 * mark it Done at the same moment run one after the other.
 */
export async function lockTicket(ticketId: string, db: Db): Promise<void> {
  await db.$queryRaw`SELECT id FROM "Ticket" WHERE id = ${ticketId} FOR UPDATE`;
}

/** True when this ticket already made its next repeating copy, even a deleted one. */
export async function hasRepeatCopy(ticketId: string, db: Db): Promise<boolean> {
  const copy = await db.ticket.findUnique({
    where: { repeatOfId: ticketId },
    select: { id: true },
  });
  return copy !== null;
}

export function insertTicket(data: Prisma.TicketUncheckedCreateInput, db: Db): Promise<TicketRow> {
  return db.ticket.create({ data, include: listInclude });
}

export function updateTicketFields(
  ticketId: string,
  changes: Partial<TicketState>,
  db: Db,
): Promise<TicketRow> {
  return db.ticket.update({ where: { id: ticketId }, data: changes, include: listInclude });
}

export function insertEvents(ticketId: string, actorId: string, events: PlannedEvent[], db: Db) {
  if (events.length === 0) return Promise.resolve({ count: 0 });
  return db.ticketEvent.createMany({
    data: events.map((e) => ({ ...e, ticketId, actorId })),
  });
}

export function markTicketDeleted(ticketId: string, now: Date) {
  return prisma.ticket.update({ where: { id: ticketId }, data: { deletedAt: now } });
}

export function restoreTicketById(ticketId: string): Promise<TicketRow> {
  return prisma.ticket.update({
    where: { id: ticketId },
    data: { deletedAt: null },
    include: listInclude,
  });
}

/** Removes for good the workspace's tickets deleted before `before`. */
export function purgeDeletedTickets(workspaceId: string, before: Date) {
  return prisma.ticket.deleteMany({ where: { workspaceId, deletedAt: { lt: before } } });
}

const noteInclude = { author: { select: { name: true } } } as const;

export function insertNote(ticketId: string, authorId: string, body: string) {
  return prisma.note.create({ data: { ticketId, authorId, body }, include: noteInclude });
}

/**
 * Finds a note that `userId` wrote, on a ticket they can still see. Anyone
 * else, including other members of the workspace, gets nothing back.
 */
export function findOwnNote(noteId: string, userId: string) {
  return prisma.note.findFirst({
    where: {
      id: noteId,
      authorId: userId,
      ticket: { deletedAt: null, workspace: { members: { some: { userId } } } },
    },
    include: noteInclude,
  });
}

export function updateNoteBody(noteId: string, body: string, editedAt: Date) {
  return prisma.note.update({
    where: { id: noteId },
    data: { body, editedAt },
    include: noteInclude,
  });
}

export function deleteNoteById(noteId: string) {
  return prisma.note.delete({ where: { id: noteId } });
}
