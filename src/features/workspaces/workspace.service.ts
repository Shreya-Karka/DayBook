import "server-only";
import { NotFoundError } from "@/server/http/errors";
import { deriveWorkspaceKey, type CreateWorkspaceInput } from "./workspace.schemas";
import type { WorkspaceDto } from "./workspace.types";
import * as repo from "./workspace.repository";

export async function listWorkspaces(userId: string): Promise<WorkspaceDto[]> {
  const memberships = await repo.findWorkspacesForUser(userId);
  return memberships.map((m) => ({
    id: m.workspace.id,
    name: m.workspace.name,
    key: m.workspace.key,
    role: m.role,
  }));
}

export async function createWorkspace(
  userId: string,
  input: CreateWorkspaceInput,
): Promise<WorkspaceDto> {
  const ws = await repo.createWorkspaceWithOwner({
    name: input.name,
    key: input.key ?? deriveWorkspaceKey(input.name),
    ownerId: userId,
  });
  return { id: ws.id, name: ws.name, key: ws.key, role: "OWNER" };
}

/** New users get one workspace so the app never opens empty-handed. */
export async function ensureDefaultWorkspace(userId: string): Promise<WorkspaceDto> {
  const existing = await listWorkspaces(userId);
  if (existing[0]) return existing[0];
  return createWorkspace(userId, { name: "My work", key: "WRK" });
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
