import type { Note, Ticket, TicketEvent, User } from "@prisma/client";
import { formatTicketKey, toIsoDay } from "./ticket.rules";
import type { NoteDto, TicketDetailDto, TicketDto, TicketEventDto } from "./ticket.types";

/** The row shape that ticket.repository's list queries return. */
export type TicketRow = Ticket & {
  workspace: { key: string };
  followUps: { status: Ticket["status"] }[];
  _count: { notes: number };
  checklist: { done: boolean }[];
};

export type TicketDetailRow = TicketRow & {
  notes: (Note & { author: Pick<User, "name"> })[];
  events: (TicketEvent & { actor: Pick<User, "name"> })[];
  followUpRows: TicketRow[];
  parent: (Ticket & { workspace: { key: string } }) | null;
};

/** Database row -> API shape. Keeps Prisma types out of the browser. */
export function toTicketDto(row: TicketRow): TicketDto {
  return {
    id: row.id,
    key: formatTicketKey(row.workspace.key, row.number),
    number: row.number,
    workspaceId: row.workspaceId,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    scheduledStart: row.scheduledStart?.toISOString() ?? null,
    durationMinutes: row.durationMinutes,
    dueDate: toIsoDay(row.dueDate),
    rescheduleCount: row.rescheduleCount,
    completedAt: row.completedAt?.toISOString() ?? null,
    parentId: row.parentId,
    repeat: row.repeat,
    noteCount: row._count.notes,
    followUpCount: row.followUps.length,
    followUpDoneCount: row.followUps.filter((f) => f.status === "DONE").length,
    checklistTotal: row.checklist.length,
    checklistDone: row.checklist.filter((i) => i.done).length,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export type NoteRow = TicketDetailRow["notes"][number];

/** `viewerId` is the signed-in person, so the screen knows which notes they may change. */
export function toNoteDto(n: NoteRow, viewerId: string): NoteDto {
  return {
    id: n.id,
    body: n.body,
    authorName: n.author.name,
    mine: n.authorId === viewerId,
    createdAt: n.createdAt.toISOString(),
    editedAt: n.editedAt?.toISOString() ?? null,
  };
}

function toEventDto(e: TicketDetailRow["events"][number]): TicketEventDto {
  return {
    id: e.id,
    type: e.type,
    fromValue: e.fromValue,
    toValue: e.toValue,
    actorName: e.actor.name,
    createdAt: e.createdAt.toISOString(),
  };
}

export function toTicketDetailDto(row: TicketDetailRow, viewerId: string): TicketDetailDto {
  return {
    ...toTicketDto(row),
    notes: row.notes.map((n) => toNoteDto(n, viewerId)),
    events: row.events.map(toEventDto),
    followUps: row.followUpRows.map(toTicketDto),
    // A deleted parent is hidden, like every other deleted ticket.
    parent:
      row.parent && !row.parent.deletedAt
        ? {
            id: row.parent.id,
            key: formatTicketKey(row.parent.workspace.key, row.parent.number),
            title: row.parent.title,
          }
        : null,
  };
}
