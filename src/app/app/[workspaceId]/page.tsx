import type { Metadata } from "next";
import { TicketList } from "@/features/tickets/components/TicketList";

export const metadata: Metadata = { title: "Tickets" };

/**
 * The workspace home: the ticket list. The layout has already checked that
 * the signed-in person belongs to this workspace. Today, Board and Calendar
 * come in Sprint 3.
 */
export default async function WorkspaceHomePage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  return <TicketList workspaceId={workspaceId} />;
}
