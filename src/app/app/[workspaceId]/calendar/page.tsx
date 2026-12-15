import type { Metadata } from "next";
import { CalendarScreen } from "@/features/calendar-view/components/CalendarScreen";

export const metadata: Metadata = { title: "Calendar" };

/**
 * The calendar (DB-35): the week or one day as a time grid. The layout has
 * already checked that the signed-in person belongs to this workspace.
 */
export default async function CalendarPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  return <CalendarScreen workspaceId={workspaceId} />;
}
