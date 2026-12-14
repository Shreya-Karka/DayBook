import { redirect } from "next/navigation";
import { auth } from "@/server/auth/auth";
import { ensureDefaultWorkspace } from "@/features/workspaces/workspace.service";

/** /app opens your first workspace, and makes one on your first visit. */
export default async function AppIndex() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/signin");
  const workspace = await ensureDefaultWorkspace(userId);
  redirect(`/app/${workspace.id}`);
}
