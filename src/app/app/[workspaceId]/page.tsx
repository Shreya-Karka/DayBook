import type { Metadata } from "next";
import { auth } from "@/server/auth/auth";
import { TodayScreen } from "@/features/today/components/TodayScreen";

export const metadata: Metadata = { title: "Today" };

/**
 * The workspace home: the Today screen (DB-33). The layout has already
 * checked that the signed-in person belongs to this workspace. The ticket
 * list lives at /app/[workspaceId]/tickets.
 */
export default async function WorkspaceHomePage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const [{ workspaceId }, session] = await Promise.all([params, auth()]);
  return <TodayScreen workspaceId={workspaceId} userName={session?.user?.name ?? null} />;
}
