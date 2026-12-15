import type { Metadata } from "next";
import { TicketList } from "@/features/tickets/components/TicketList";

export const metadata: Metadata = { title: "Tickets" };

/**
 * Every open ticket in the workspace, grouped by status. The layout has
 * already checked that the signed-in person belongs to this workspace.
 */
export default async function TicketsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  return <TicketList workspaceId={workspaceId} />;
}
