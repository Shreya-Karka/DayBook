import "server-only";
import { loadWeek } from "@/features/review/review.service";
import { findUserTimeZone } from "@/features/tickets/ticket.repository";
import { assertMember } from "@/features/workspaces/workspace.service";
import { addDayKey } from "@/lib/zoned-time";
import { buildWeekInsights } from "./insights.rules";
import type { InsightsDto } from "./insights.types";

/**
 * Insights (DB-226): where the chosen week's planned time went, next to the
 * week before. Read-only. `week` is the week's first day, as the screen
 * picks it from the person's Monday or Sunday setting.
 */
export async function getInsights(
  userId: string,
  workspaceId: string,
  week: string,
): Promise<InsightsDto> {
  await assertMember(userId, workspaceId);
  const timeZone = await findUserTimeZone(userId);
  const previousWeek = addDayKey(week, -7);
  const [current, previous] = await Promise.all([
    loadWeek(workspaceId, week, timeZone),
    loadWeek(workspaceId, previousWeek, timeZone),
  ]);
  return {
    timeZone,
    current: buildWeekInsights({ week, ...current }),
    previous: buildWeekInsights({ week: previousWeek, ...previous }),
  };
}
