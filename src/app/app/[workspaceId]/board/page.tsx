import type { Metadata } from "next";
import { BoardScreen } from "@/features/board/components/BoardScreen";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta.titles");
  return { title: t("board") };
}

/**
 * The board (DB-34): To do, Doing and Done as columns. The layout has
 * already checked that the signed-in person belongs to this workspace.
 */
export default async function BoardPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  return <BoardScreen workspaceId={workspaceId} />;
}
