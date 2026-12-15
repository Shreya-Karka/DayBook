import type { Metadata } from "next";
import { BoardScreen } from "@/features/board/components/BoardScreen";

export const metadata: Metadata = { title: "Board" };

/**
 * The board (DB-34): To do, Doing and Done as columns. The layout has
 * already checked that the signed-in person belongs to this workspace.
 */
export default async function BoardPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  return <BoardScreen workspaceId={workspaceId} />;
}
