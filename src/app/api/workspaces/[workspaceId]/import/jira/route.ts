import { requireUserId } from "@/server/auth/session";
import { ok, parseBody, route, type RouteContext } from "@/server/http/route";
import { jiraImportSchema } from "@/features/import/import.schemas";
import { previewJiraImport, saveJiraImport } from "@/features/import/import.service";

type Ctx = RouteContext<{ workspaceId: string }>;

/**
 * POST /api/workspaces/:id/import/jira: reads a Jira CSV export (DB-228).
 * With `save: false` it only answers what would be created; with
 * `save: true` it creates the new tickets, all at once or not at all.
 */
export const POST = route(async (req, { params }: Ctx) => {
  const userId = await requireUserId();
  const { workspaceId } = await params;
  const { csv, save } = await parseBody(req, jiraImportSchema);
  return ok(
    save
      ? await saveJiraImport(userId, workspaceId, csv)
      : await previewJiraImport(userId, workspaceId, csv),
  );
});
