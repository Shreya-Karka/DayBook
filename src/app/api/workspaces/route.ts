import { requireUserId } from "@/server/auth/session";
import { ok, parseBody, route } from "@/server/http/route";
import { createWorkspaceSchema } from "@/features/workspaces/workspace.schemas";
import * as workspaces from "@/features/workspaces/workspace.service";

/** GET /api/workspaces: the workspaces the signed-in user belongs to. */
export const GET = route(async () => {
  const userId = await requireUserId();
  return ok(await workspaces.listWorkspaces(userId));
});

/** POST /api/workspaces: create a workspace owned by the user. */
export const POST = route(async (req) => {
  const userId = await requireUserId();
  const input = await parseBody(req, createWorkspaceSchema);
  return ok(await workspaces.createWorkspace(userId, input), 201);
});
