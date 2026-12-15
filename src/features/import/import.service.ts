import "server-only";
import { prisma } from "@/server/db/prisma";
import { ConflictError, ValidationError } from "@/server/http/errors";
import { assertMember } from "@/features/workspaces/workspace.service";
import { fromIsoDay } from "@/features/tickets/ticket.rules";
import { readJiraCsv } from "./jira-import.rules";
import {
  IMPORT_MAX_BYTES,
  type ImportPreviewDto,
  type ImportResultDto,
  type ImportRowDto,
} from "./import.types";

/**
 * Import from a Jira CSV export (DB-228). Every call reads the file again,
 * so the preview and the save always agree with what is in the workspace
 * at that moment.
 */

function readFile(csv: string) {
  if (new TextEncoder().encode(csv).length > IMPORT_MAX_BYTES) {
    throw new ValidationError("import.tooBig");
  }
  const result = readJiraCsv(csv);
  if (!result.ok) throw new ValidationError(`import.${result.problem}`);
  return result;
}

/** Splits the rows into new ones and ones an earlier import already made. */
async function sortRows(workspaceId: string, rows: ImportRowDto[]) {
  const existing = await prisma.ticket.findMany({
    // Deleted tickets count too: importing again shouldn't bring them back.
    where: { workspaceId, externalKey: { in: rows.map((r) => r.key) } },
    select: { externalKey: true },
  });
  const here = new Set(existing.map((t) => t.externalKey));
  return {
    newTickets: rows.filter((r) => !here.has(r.key)),
    alreadyHere: rows.filter((r) => here.has(r.key)).map((r) => r.key),
  };
}

export async function previewJiraImport(
  userId: string,
  workspaceId: string,
  csv: string,
): Promise<ImportPreviewDto> {
  await assertMember(userId, workspaceId);
  const { rows, problems } = readFile(csv);
  return { ...(await sortRows(workspaceId, rows)), problems };
}

/**
 * Creates every new ticket in one transaction: all of them or none. Rows that
 * couldn't be read were listed in the preview and are left out.
 */
export async function saveJiraImport(
  userId: string,
  workspaceId: string,
  csv: string,
): Promise<ImportResultDto> {
  await assertMember(userId, workspaceId);
  const { rows, problems } = readFile(csv);
  const { newTickets, alreadyHere } = await sortRows(workspaceId, rows);
  const result = {
    created: newTickets.length,
    alreadyHere: alreadyHere.length,
    skipped: problems.length,
  };
  if (newTickets.length === 0) return result;

  const now = new Date();
  try {
    await prisma.$transaction(
      async (tx) => {
        // Reserve a block of numbers at once. The UPDATE locks the workspace
        // row, so tickets made meanwhile can't take the same numbers.
        const ws = await tx.workspace.update({
          where: { id: workspaceId },
          data: { nextNumber: { increment: newTickets.length } },
          select: { nextNumber: true },
        });
        const first = ws.nextNumber - newTickets.length;
        const created = await tx.ticket.createManyAndReturn({
          data: newTickets.map((row, i) => ({
            workspaceId,
            number: first + i,
            title: row.title,
            description: row.description,
            status: row.status,
            priority: row.priority,
            dueDate: fromIsoDay(row.dueDate),
            completedAt: row.status === "DONE" ? now : null,
            externalKey: row.key,
            createdById: userId,
          })),
          select: { id: true },
        });
        await tx.ticketEvent.createMany({
          data: created.map((t) => ({ ticketId: t.id, actorId: userId, type: "CREATED" as const })),
        });
      },
      { timeout: 30_000 },
    );
  } catch (err) {
    // Someone imported the same file at the same moment: nothing was saved.
    if ((err as { code?: string }).code === "P2002") throw new ConflictError("import.changed");
    throw err;
  }
  return result;
}
