import { requireUserId } from "@/server/auth/session";
import { noContent, ok, parseBody, route, type RouteContext } from "@/server/http/route";
import { updateItemSchema } from "@/features/checklists/checklist.schemas";
import * as checklist from "@/features/checklists/checklist.service";

type Ctx = RouteContext<{ itemId: string }>;

/** PATCH /api/checklist-items/:id: tick, untick or rename an item. */
export const PATCH = route(async (req, { params }: Ctx) => {
  const userId = await requireUserId();
  const { itemId } = await params;
  const input = await parseBody(req, updateItemSchema);
  return ok(await checklist.updateItem(userId, itemId, input));
});

/** DELETE /api/checklist-items/:id */
export const DELETE = route(async (_req, { params }: Ctx) => {
  const userId = await requireUserId();
  const { itemId } = await params;
  await checklist.deleteItem(userId, itemId);
  return noContent();
});
