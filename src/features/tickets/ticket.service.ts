import "server-only";
import { prisma, type Db } from "@/server/db/prisma";
import { NotFoundError, ValidationError } from "@/server/http/errors";
import { assertMember } from "@/features/workspaces/workspace.service";
import { allocateTicketNumber } from "@/features/workspaces/workspace.repository";
import { toNoteDto, toTicketDetailDto, toTicketDto, type TicketRow } from "./ticket.mapper";
import { fromIsoDay, planTicketUpdate } from "./ticket.rules";
import { planRepeatCopy } from "./repeat";
import type {
  AddNoteInput,
  UpdateNoteInput,
  CreateTicketInput,
  ListTicketsQuery,
  UpdateTicketInput,
} from "./ticket.schemas";
import type { NoteDto, TicketDetailDto, TicketDto } from "./ticket.types";
import * as repo from "./ticket.repository";

/**
 * Ticket use cases. Each public function = one thing a user can do. They
 * check permission first, then apply rules, then persist. This is the
 * equivalent of a Spring @Service.
 */

export async function listTickets(
  userId: string,
  workspaceId: string,
  query: ListTicketsQuery,
): Promise<TicketDto[]> {
  await assertMember(userId, workspaceId);
  const rows =
    query.scope === "range" && query.from && query.to
      ? await repo.findTicketsScheduledBetween(
          workspaceId,
          new Date(query.from),
          new Date(query.to),
        )
      : await repo.findActiveTickets(workspaceId, new Date());
  return rows.map(toTicketDto);
}

export async function getTicket(userId: string, ticketId: string): Promise<TicketDetailDto> {
  const row = await repo.findTicketDetailForUser(ticketId, userId);
  if (!row) throw new NotFoundError("ticket");
  return toTicketDetailDto(row, userId);
}

export async function createTicket(
  userId: string,
  workspaceId: string,
  input: CreateTicketInput,
): Promise<TicketDto> {
  await assertMember(userId, workspaceId);

  if (input.parentId) {
    const parent = await repo.findTicketForUser(input.parentId, userId);
    if (!parent || parent.workspaceId !== workspaceId) {
      throw new ValidationError("followUpWorkspace");
    }
  }

  // Number allocation, ticket insert and the "created" event commit together
  // or not at all.
  const row = await prisma.$transaction((tx) => insertNewTicket(tx, userId, workspaceId, input));

  return toTicketDto(row);
}

/**
 * Writes one new ticket, with its number and "created" event, inside a
 * transaction the caller opened. Checks nothing: createTicket checks access
 * first. The demo sign-in uses it to add its samples under its own lock.
 */
export async function insertNewTicket(
  tx: Db,
  userId: string,
  workspaceId: string,
  input: CreateTicketInput & { repeatOfId?: string },
): Promise<TicketRow> {
  const now = new Date();
  const status = input.status ?? "TODO";
  const number = await allocateTicketNumber(workspaceId, tx);
  const ticket = await repo.insertTicket(
    {
      workspaceId,
      number,
      title: input.title,
      description: input.description ?? "",
      status,
      priority: input.priority ?? "MEDIUM",
      scheduledStart: input.scheduledStart ? new Date(input.scheduledStart) : null,
      durationMinutes: input.durationMinutes ?? 60,
      dueDate: fromIsoDay(input.dueDate ?? null),
      completedAt: status === "DONE" ? now : null,
      parentId: input.parentId ?? null,
      repeat: input.repeat ?? null,
      repeatOfId: input.repeatOfId ?? null,
      createdById: userId,
    },
    tx,
  );
  await repo.insertEvents(
    ticket.id,
    userId,
    [{ type: "CREATED", fromValue: null, toValue: null }],
    tx,
  );
  return ticket;
}

export async function createFollowUp(
  userId: string,
  parentId: string,
  input: CreateTicketInput,
): Promise<TicketDto> {
  const parent = await repo.findTicketForUser(parentId, userId);
  if (!parent) throw new NotFoundError("ticket");
  return createTicket(userId, parent.workspaceId, {
    ...input,
    priority: input.priority ?? parent.priority,
    parentId,
  });
}

export async function updateTicket(
  userId: string,
  ticketId: string,
  input: UpdateTicketInput,
): Promise<TicketDto> {
  const row = await prisma.$transaction(async (tx) => {
    // Marking Done can create the next copy of a repeating ticket. Locking
    // the row first means two Done clicks at once run one after the other:
    // the second sees the ticket already done and makes no second copy.
    if (input.status === "DONE") await repo.lockTicket(ticketId, tx);

    const before = await repo.findTicketForUser(ticketId, userId, tx);
    if (!before) throw new NotFoundError("ticket");

    // Only a move to a later day counts as "moved", and "day" is the person's own day.
    const needsZone = input.scheduledStart !== undefined || input.status === "DONE";
    const timeZone = needsZone ? await repo.findUserTimeZone(userId, tx) : "UTC";
    const now = new Date();
    const plan = planTicketUpdate(before, input, now, timeZone);
    if (Object.keys(plan.changes).length === 0) return before;

    const updated = await repo.updateTicketFields(ticketId, plan.changes, tx);
    await repo.insertEvents(ticketId, userId, plan.events, tx);
    if (plan.changes.status === "DONE") {
      await createNextRepeat(tx, userId, updated, now, timeZone);
    }
    return updated;
  });
  return toTicketDto(row);
}

/**
 * Creates the next copy of a repeating ticket that was just marked Done
 * (DB-199). A ticket makes at most one copy, ever: reopening it and marking
 * it Done again does not make another. The copy is a fresh To Do ticket
 * with the same title, details, urgency, estimate and rule.
 */
async function createNextRepeat(
  tx: Db,
  userId: string,
  done: TicketRow,
  now: Date,
  timeZone: string,
): Promise<void> {
  const copy = planRepeatCopy(done, now, timeZone);
  if (!copy) return;
  if (await repo.hasRepeatCopy(done.id, tx)) return;
  await insertNewTicket(tx, userId, done.workspaceId, {
    title: done.title,
    description: done.description,
    priority: done.priority,
    durationMinutes: done.durationMinutes,
    scheduledStart: copy.scheduledStart?.toISOString() ?? null,
    dueDate: copy.dueDay,
    repeat: done.repeat,
    repeatOfId: done.id,
  });
}

/** How long a deleted ticket can still be brought back with Undo. */
export const RESTORE_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Deletes a ticket so it can still be undone: it is hidden at once and
 * removed for good a day later. Follow-ups are kept; when the ticket is
 * finally removed, their parent link is cleared by the database (SetNull).
 */
export async function deleteTicket(userId: string, ticketId: string): Promise<void> {
  const ticket = await repo.findTicketForUser(ticketId, userId);
  if (!ticket) throw new NotFoundError("ticket");
  const now = new Date();
  await repo.markTicketDeleted(ticketId, now);
  await repo.purgeDeletedTickets(ticket.workspaceId, new Date(now.getTime() - RESTORE_WINDOW_MS));
}

/** Undo for a delete. Only works while the ticket has not been removed for good. */
export async function restoreTicket(userId: string, ticketId: string): Promise<TicketDto> {
  const ticket = await repo.findDeletedTicketForUser(ticketId, userId);
  if (!ticket) throw new NotFoundError("ticket");
  return toTicketDto(await repo.restoreTicketById(ticketId));
}

export async function addNote(
  userId: string,
  ticketId: string,
  input: AddNoteInput,
): Promise<NoteDto> {
  const ticket = await repo.findTicketForUser(ticketId, userId);
  if (!ticket) throw new NotFoundError("ticket");
  const note = await repo.insertNote(ticketId, userId, input.body);
  return toNoteDto(note, userId);
}

/** Changes a note. Only its author may; anyone else gets "not found". */
export async function updateNote(
  userId: string,
  noteId: string,
  input: UpdateNoteInput,
): Promise<NoteDto> {
  const note = await repo.findOwnNote(noteId, userId);
  if (!note) throw new NotFoundError("note");
  if (note.body === input.body) return toNoteDto(note, userId);
  return toNoteDto(await repo.updateNoteBody(noteId, input.body, new Date()), userId);
}

/** Deletes a note for good. Only its author may. */
export async function deleteNote(userId: string, noteId: string): Promise<void> {
  const note = await repo.findOwnNote(noteId, userId);
  if (!note) throw new NotFoundError("note");
  await repo.deleteNoteById(noteId);
}
