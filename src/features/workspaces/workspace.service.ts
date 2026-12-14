import "server-only";
import type { Db } from "@/server/db/prisma";
import { ConflictError, NotFoundError, ValidationError } from "@/server/http/errors";
import {
  MAX_WORKSPACES_PER_USER,
  deriveWorkspaceKey,
  pickFreeKey,
  type CreateWorkspaceInput,
} from "./workspace.schemas";
import type { WorkspaceDto } from "./workspace.types";
import * as repo from "./workspace.repository";

type Membership = Awaited<ReturnType<typeof repo.findWorkspacesForUser>>[number];

function toDto(m: Membership): WorkspaceDto {
  return { id: m.workspace.id, name: m.workspace.name, key: m.workspace.key, role: m.role };
}

export async function listWorkspaces(userId: string): Promise<WorkspaceDto[]> {
  return (await repo.findWorkspacesForUser(userId)).map(toDto);
}

/** Creates a workspace inside an open per-user lock. */
async function createLocked(userId: string, input: CreateWorkspaceInput, tx: Db) {
  const existing = await repo.findWorkspacesForUser(userId, tx);
  if (existing.length >= MAX_WORKSPACES_PER_USER) {
    throw new ValidationError(`You can have up to ${MAX_WORKSPACES_PER_USER} workspaces.`);
  }
  const taken = existing.map((m) => m.workspace.key);

  // A key the person typed must be free; a key we made up is made free.
  let key: string;
  if (input.key) {
    if (taken.includes(input.key)) {
      throw new ConflictError(`You already have a workspace with the key ${input.key}.`);
    }
    key = input.key;
  } else {
    key = pickFreeKey(deriveWorkspaceKey(input.name), taken);
  }

  const ws = await repo.createWorkspaceWithOwner({ name: input.name, key, ownerId: userId }, tx);
  return { id: ws.id, name: ws.name, key: ws.key, role: "OWNER" as const };
}

export function createWorkspace(
  userId: string,
  input: CreateWorkspaceInput,
): Promise<WorkspaceDto> {
  return repo.withUserLock(userId, (tx) => createLocked(userId, input, tx));
}

/**
 * New users get one workspace so the app never opens empty-handed. Safe to
 * call many times at once: the lock makes sure only one is ever created.
 */
export function ensureDefaultWorkspace(userId: string): Promise<WorkspaceDto> {
  return repo.withUserLock(userId, async (tx) => {
    const existing = await repo.findWorkspacesForUser(userId, tx);
    if (existing[0]) return toDto(existing[0]);
    return createLocked(userId, { name: "My work", key: "WRK" }, tx);
  });
}

/**
 * The single permission check for workspace data. Every service method that
 * reads or writes a workspace's tickets goes through here first.
 */
export async function assertMember(userId: string, workspaceId: string) {
  const membership = await repo.findMembership(workspaceId, userId);
  if (!membership) throw new NotFoundError("Workspace");
  return membership;
}
