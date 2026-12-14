import { requireUserId } from "@/server/auth/session";
import { noContent, ok, parseBody, route, type RouteContext } from "@/server/http/route";
import { updateNoteSchema } from "@/features/tickets/ticket.schemas";
import * as tickets from "@/features/tickets/ticket.service";

type Ctx = RouteContext<{ noteId: string }>;

/** PATCH /api/notes/:id: change your own note. */
export const PATCH = route(async (req, { params }: Ctx) => {
  const userId = await requireUserId();
  const { noteId } = await params;
  const input = await parseBody(req, updateNoteSchema);
  return ok(await tickets.updateNote(userId, noteId, input));
});

/** DELETE /api/notes/:id: delete your own note. */
export const DELETE = route(async (_req, { params }: Ctx) => {
  const userId = await requireUserId();
  const { noteId } = await params;
  await tickets.deleteNote(userId, noteId);
  return noContent();
});
