import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { InsightsScreen } from "@/features/insights/components/InsightsScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta.titles");
  return { title: t("insights") };
}

/**
 * Insights (DB-226): where a week's planned time went. It sits under Review
 * because both look back on a week. The layout has already checked that the
 * signed-in person belongs to this workspace.
 */
export default async function InsightsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  return <InsightsScreen workspaceId={workspaceId} />;
}
