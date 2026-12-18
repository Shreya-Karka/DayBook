import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { LocaleSync } from "@/features/settings/components/LocaleSync";
import { TimeZoneSync } from "@/features/settings/components/TimeZoneSync";
import { InstallHint } from "@/features/pwa/components/InstallHint";
import { OfflineBanner } from "@/features/pwa/components/OfflineBanner";
import { KeyboardShortcuts } from "@/features/shortcuts/components/KeyboardShortcuts";
import type { WorkspaceDto } from "@/features/workspaces/workspace.types";
import type { ShellUser } from "../shell.types";
import { BottomTabs } from "./BottomTabs";
import { NavTabs } from "./NavTabs";
import { ThemeToggle } from "./ThemeToggle";
import { UserMenu } from "./UserMenu";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher";
import { useTranslations } from "next-intl";

/**
 * The frame on every signed-in screen: a deep green top bar with the logo,
 * workspace, screens, theme and account, then the page. On a phone (below
 * 640px) the screens move to a tab bar at the bottom (DB-37), so the top bar
 * keeps only the logo, workspace, theme and account.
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
  const t = useTranslations();
  return (
    <div className="flex min-h-dvh flex-col">
      <TimeZoneSync />
      <LocaleSync />
      <KeyboardShortcuts workspaceId={workspace.id} />
      <a
        href="#main"
        className="bg-accent text-accent-ink sr-only z-50 rounded-xl px-3 py-2 focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        {t("nav.skip")}
      </a>
      <header className="bg-brand text-brand-ink sticky top-0 z-40">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-1 px-3 sm:gap-3 sm:px-6">
          <Link
            href={`/app/${workspace.id}`}
            aria-label={t("common.home")}
            className="grid size-11 shrink-0 place-items-center rounded-xl sm:size-auto sm:p-1"
          >
            <Logo size={30} />
          </Link>
          <WorkspaceSwitcher current={workspace} initial={workspaces} />
          <div className="ml-3 hidden sm:block">
            <NavTabs workspaceId={workspace.id} />
          </div>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <ThemeToggle />
            <UserMenu user={user} />
          </div>
        </div>
        {/* A thin band in the logo's colours under the bar (DB-224). */}
        <div aria-hidden className="from-accent via-sage to-coral h-1 bg-gradient-to-r" />
        <OfflineBanner />
      </header>
      <main
        id="main"
        className="mx-auto w-full max-w-[1400px] flex-1 px-4 pt-6 pb-28 sm:px-6 sm:py-8"
      >
        <InstallHint />
        {children}
      </main>
      <BottomTabs workspaceId={workspace.id} />
    </div>
  );
}
