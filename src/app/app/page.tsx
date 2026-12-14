import type { Metadata } from "next";
import { Wordmark } from "@/components/ui/Logo";
import { auth } from "@/server/auth/auth";
import { signOutAction } from "@/server/auth/actions";
import { ensureDefaultWorkspace, listWorkspaces } from "@/features/workspaces/workspace.service";

export const metadata: Metadata = { title: "Planner" };

/**
 * Signed-in home. For Sprint 1 it proves sign-in works end to end: it shows
 * who you are and your workspaces. The real planner screens replace it in
 * Sprint 2 (app shell, DB-29) and Sprint 3 (Today, Board, Calendar).
 */
export default async function PlannerHomePage() {
  const session = await auth();
  const userId = session!.user!.id!;
  await ensureDefaultWorkspace(userId);
  const workspaces = await listWorkspaces(userId);
  const firstName = session?.user?.name?.split(" ")[0];

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-8 px-6 py-10">
      <header className="flex items-center justify-between">
        <Wordmark />
        <form action={signOutAction}>
          <button type="submit" className="text-brand h-10 rounded-xl px-3 text-sm font-semibold">
            Sign out
          </button>
        </form>
      </header>
      <section className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-bold tracking-tight">
          {firstName ? `Hi ${firstName}, you're in.` : "You're in."}
        </h1>
        <p className="text-muted">
          Signed in as {session?.user?.email}. Your planner screens are on the way.
        </p>
      </section>
      <section className="bg-surface border-line rounded-2xl border p-5">
        <h2 className="text-sm font-semibold">Your workspaces</h2>
        <ul className="mt-3 flex flex-col gap-2">
          {workspaces.map((w) => (
            <li key={w.id} className="flex items-center justify-between text-sm">
              <span>{w.name}</span>
              <span className="text-muted font-mono">{w.key}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
