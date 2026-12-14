import "server-only";
import { prisma, type Db } from "@/server/db/prisma";

/** Data access for workspaces. Like a Spring Data repository: queries only, no rules. */

export function findWorkspacesForUser(userId: string, db: Db = prisma) {
  return db.workspaceMember.findMany({
    where: { userId },
    include: { workspace: true },
    orderBy: { createdAt: "asc" },
  });
}

export function findMembership(workspaceId: string, userId: string, db: Db = prisma) {
  return db.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId } },
    include: { workspace: true },
  });
}

/**
 * Runs work for one person inside a transaction that holds a lock on that
 * person. Two requests at the same moment (for example the sign-up event and
 * the first page load) then run one after the other, never side by side.
 */
export function withUserLock<T>(userId: string, work: (tx: Db) => Promise<T>): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}))`;
    return work(tx);
  });
}

export function createWorkspaceWithOwner(
  data: { name: string; key: string; ownerId: string },
  db: Db = prisma,
) {
  return db.workspace.create({
    data: {
      name: data.name,
      key: data.key,
      members: { create: { userId: data.ownerId, role: "OWNER" } },
    },
  });
}

/**
 * Reserves the next ticket number. The UPDATE ... SET n = n + 1 locks the
 * workspace row until the transaction ends, so two tickets created at the
 * same moment can never get the same number.
 */
export async function allocateTicketNumber(workspaceId: string, db: Db): Promise<number> {
  const ws = await db.workspace.update({
    where: { id: workspaceId },
    data: { nextNumber: { increment: 1 } },
    select: { nextNumber: true },
  });
  return ws.nextNumber - 1;
}
