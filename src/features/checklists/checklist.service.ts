import "server-only";
import { prisma, type Db } from "@/server/db/prisma";
import { NotFoundError, ValidationError } from "@/server/http/errors";
import { insertNewTicket } from "@/features/tickets/ticket.service";
import { toTicketDto } from "@/features/tickets/ticket.mapper";
import type { TicketDto } from "@/features/tickets/ticket.types";
import { toItemDto } from "./checklist.mapper";
import { insertAt, isSameSet } from "./checklist.rules";
import type { AddItemInput, ReorderInput, UpdateItemInput } from "./checklist.schemas";
import { MAX_CHECKLIST_ITEMS, type ChecklistItemDto } from "./checklist.types";
import * as repo from "./checklist.repository";

/**
 * Checklist use cases (DB-200). Anyone who can see the ticket can change its
 * checklist, the same as its status or title. Each change that touches the
 * order runs in a transaction with the ticket's row locked, so two quick
 * edits can't leave two items in one place.
 */

async function requireTicket(userId: string, ticketId: string, db: Db = prisma) {
  const ticket = await repo.findTicketForUser(ticketId, userId, db);
  if (!ticket) throw new NotFoundError("ticket");
  return ticket;
}

export async function listItems(userId: string, ticketId: string): Promise<ChecklistItemDto[]> {
  await requireTicket(userId, ticketId);
  return (await repo.findItems(ticketId)).map(toItemDto);
}

export async function addItem(
  userId: string,
  ticketId: string,
  input: AddItemInput,
): Promise<ChecklistItemDto> {
  return prisma.$transaction(async (tx) => {
    await requireTicket(userId, ticketId, tx);
    await repo.lockTicket(ticketId, tx);
    const count = await tx.checklistItem.count({ where: { ticketId } });
    if (count >= MAX_CHECKLIST_ITEMS) {
      throw new ValidationError("checklistFull", { max: MAX_CHECKLIST_ITEMS });
    }
    const position = insertAt(count, input.position);
    await repo.shiftDown(ticketId, position, tx);
    const item = await tx.checklistItem.create({
      data: { ticketId, text: input.text, done: input.done ?? false, position },
    });
    return toItemDto(item);
  });
}

export async function updateItem(
  userId: string,
  itemId: string,
  input: UpdateItemInput,
): Promise<ChecklistItemDto> {
  const item = await repo.findItemForUser(itemId, userId);
  if (!item) throw new NotFoundError("checklistItem");
  const updated = await prisma.checklistItem.update({ where: { id: itemId }, data: input });
  return toItemDto(updated);
}

export async function deleteItem(userId: string, itemId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const item = await repo.findItemForUser(itemId, userId, tx);
    if (!item) throw new NotFoundError("checklistItem");
    await repo.lockTicket(item.ticketId, tx);
    await tx.checklistItem.delete({ where: { id: itemId } });
    await repo.shiftUp(item.ticketId, item.position, tx);
  });
}

export async function reorder(
  userId: string,
  ticketId: string,
  input: ReorderInput,
): Promise<ChecklistItemDto[]> {
  return prisma.$transaction(async (tx) => {
    await requireTicket(userId, ticketId, tx);
    await repo.lockTicket(ticketId, tx);
    const current = await repo.findItems(ticketId, tx);
    if (
      !isSameSet(
        current.map((i) => i.id),
        input.ids,
      )
    ) {
      throw new ValidationError("checklistChanged");
    }
    await repo.writeOrder(input.ids, tx);
    return (await repo.findItems(ticketId, tx)).map(toItemDto);
  });
}

/**
 * Turns an item into a follow-up ticket: the item's text becomes the new
 * ticket's title, it links back to this ticket with the same urgency, and
 * the item leaves the checklist. Both happen together or not at all.
 */
export async function itemToFollowUp(userId: string, itemId: string): Promise<TicketDto> {
  const row = await prisma.$transaction(async (tx) => {
    const item = await repo.findItemForUser(itemId, userId, tx);
    if (!item) throw new NotFoundError("checklistItem");
    await repo.lockTicket(item.ticketId, tx);
    const followUp = await insertNewTicket(tx, userId, item.ticket.workspaceId, {
      title: item.text,
      priority: item.ticket.priority,
      parentId: item.ticketId,
    });
    await tx.checklistItem.delete({ where: { id: itemId } });
    await repo.shiftUp(item.ticketId, item.position, tx);
    return followUp;
  });
  return toTicketDto(row);
}
