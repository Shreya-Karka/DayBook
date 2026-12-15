import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ReviewScreen } from "@/features/review/components/ReviewScreen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta.titles");
  return { title: t("review") };
}

/**
 * The weekly review (DB-201). The layout has already checked that the
 * signed-in person belongs to this workspace.
 */
export default async function ReviewPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  return <ReviewScreen workspaceId={workspaceId} />;
}
