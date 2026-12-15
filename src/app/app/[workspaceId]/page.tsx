import type { Metadata } from "next";
import { auth } from "@/server/auth/auth";
import { TodayScreen } from "@/features/today/components/TodayScreen";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta.titles");
  return { title: t("today") };
}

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
