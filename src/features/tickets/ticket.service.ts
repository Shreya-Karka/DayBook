import "server-only";
import { prisma } from "@/server/db/prisma";
import { NotFoundError, ValidationError } from "@/server/http/errors";
import { assertMember } from "@/features/workspaces/workspace.service";
import { allocateTicketNumber } from "@/features/workspaces/workspace.repository";
import { toTicketDetailDto, toTicketDto } from "./ticket.mapper";
import { planTicketUpdate } from "./ticket.rules";
import type {
  AddNoteInput,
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
  if (!row) throw new NotFoundError("Ticket");
  return toTicketDetailDto(row);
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
      throw new ValidationError("A follow-up must belong to a ticket in the same workspace.");
    }
  }

  const now = new Date();
  const status = input.status ?? "TODO";

  // Number allocation, ticket insert and the "created" event commit together
  // or not at all.
  const row = await prisma.$transaction(async (tx) => {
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
        completedAt: status === "DONE" ? now : null,
        parentId: input.parentId ?? null,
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
  });

  return toTicketDto(row);
}

export async function createFollowUp(
  userId: string,
  parentId: string,
  input: CreateTicketInput,
): Promise<TicketDto> {
  const parent = await repo.findTicketForUser(parentId, userId);
  if (!parent) throw new NotFoundError("Ticket");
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
    const before = await repo.findTicketForUser(ticketId, userId, tx);
    if (!before) throw new NotFoundError("Ticket");

    const plan = planTicketUpdate(before, input, new Date());
    if (Object.keys(plan.changes).length === 0) return before;

    const updated = await repo.updateTicketFields(ticketId, plan.changes, tx);
    await repo.insertEvents(ticketId, userId, plan.events, tx);
    return updated;
  });
  return toTicketDto(row);
}

export async function deleteTicket(userId: string, ticketId: string): Promise<void> {
  const ticket = await repo.findTicketForUser(ticketId, userId);
  if (!ticket) throw new NotFoundError("Ticket");
  // Follow-ups are kept; their parent link is cleared by the database (SetNull).
  await repo.deleteTicketById(ticketId);
}

export async function addNote(
  userId: string,
  ticketId: string,
  input: AddNoteInput,
): Promise<NoteDto> {
  const ticket = await repo.findTicketForUser(ticketId, userId);
  if (!ticket) throw new NotFoundError("Ticket");
  const note = await repo.insertNote(ticketId, userId, input.body);
  return {
    id: note.id,
    body: note.body,
    authorName: note.author.name,
    createdAt: note.createdAt.toISOString(),
  };
}
