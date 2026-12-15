import type { Metadata } from "next";
import { TicketList } from "@/features/tickets/components/TicketList";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta.titles");
  return { title: t("tickets") };
}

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
