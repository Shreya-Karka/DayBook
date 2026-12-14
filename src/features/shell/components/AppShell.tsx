import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { TimeZoneSync } from "@/features/settings/components/TimeZoneSync";
import type { WorkspaceDto } from "@/features/workspaces/workspace.types";
import type { ShellUser } from "../shell.types";
import { NavTabs } from "./NavTabs";
import { ThemeToggle } from "./ThemeToggle";
import { UserMenu } from "./UserMenu";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher";

/**
 * The frame on every signed-in screen: a deep green top bar with the logo,
 * workspace, screens, theme and account, then the page. On a phone the bar
 * keeps the same parts, with tab labels hidden to save room.
 */
export function AppShell({
  user,
  workspace,
  workspaces,
  children,
}: {
  user: ShellUser;
  workspace: WorkspaceDto;
  workspaces: WorkspaceDto[];
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <TimeZoneSync />
      <a
        href="#main"
        className="bg-accent text-accent-ink sr-only z-50 rounded-xl px-3 py-2 focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <header className="bg-brand text-brand-ink sticky top-0 z-40">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-1 px-3 sm:gap-3 sm:px-6">
          <Link
            href={`/app/${workspace.id}`}
            aria-label="Daybook home"
            className="shrink-0 rounded-xl p-1"
          >
            <Logo size={30} />
          </Link>
          <WorkspaceSwitcher current={workspace} initial={workspaces} />
          <div className="ml-1 sm:ml-3">
            <NavTabs workspaceId={workspace.id} />
          </div>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <ThemeToggle />
            <UserMenu user={user} />
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}
