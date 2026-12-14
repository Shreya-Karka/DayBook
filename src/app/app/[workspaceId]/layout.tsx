import { notFound, redirect } from "next/navigation";
import { auth } from "@/server/auth/auth";
import { listWorkspaces } from "@/features/workspaces/workspace.service";
import { AppShell } from "@/features/shell/components/AppShell";

/**
 * The frame around every screen of one workspace: top bar, menu and theme.
 * A workspace you don't belong to is a plain 404, the same as one that
 * doesn't exist, so ids can't be probed.
 */
export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ workspaceId: string }>;
}) {
  const session = await auth();
  const userId = session?.user?.id;
  const { workspaceId } = await params;
  if (!userId) redirect(`/signin?next=${encodeURIComponent(`/app/${workspaceId}`)}`);

  const workspaces = await listWorkspaces(userId);
  const workspace = workspaces.find((w) => w.id === workspaceId);
  if (!workspace) notFound();

  return (
    <AppShell
      user={{
        name: session.user?.name ?? null,
        email: session.user?.email ?? null,
        image: session.user?.image ?? null,
      }}
      workspace={workspace}
      workspaces={workspaces}
    >
      {children}
    </AppShell>
  );
}
