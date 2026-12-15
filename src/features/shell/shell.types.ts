import type { IconName } from "@/components/ui/Icon";

/** The signed-in person, as the app shell shows them. */
export interface ShellUser {
  name: string | null;
  email: string | null;
  image: string | null;
}

export interface NavItem {
  /** Path inside the workspace: "" is the workspace home, "settings" is /app/[id]/settings. */
  segment: string;
  label: string;
  icon: IconName;
}

/**
 * The screens in the top menu. Today is the workspace home (DB-33), Board
 * came with DB-34 and Calendar with DB-35. Every screen lives under /app/[workspaceId]
 * so the menu needs no other state.
 */
export const NAV_ITEMS: NavItem[] = [
  { segment: "", label: "Today", icon: "today" },
  { segment: "tickets", label: "Tickets", icon: "list" },
  { segment: "board", label: "Board", icon: "board" },
  { segment: "calendar", label: "Calendar", icon: "calendar" },
  { segment: "settings", label: "Settings", icon: "settings" },
];

/** Builds a link to a screen inside a workspace. */
export function workspaceHref(workspaceId: string, segment: string): string {
  return segment ? `/app/${workspaceId}/${segment}` : `/app/${workspaceId}`;
}

/** True when the current path is that screen (the home tab only matches exactly). */
export function isActivePath(pathname: string, workspaceId: string, segment: string): boolean {
  const href = workspaceHref(workspaceId, segment);
  return segment ? pathname === href || pathname.startsWith(`${href}/`) : pathname === href;
}

/** One letter for the avatar when there is no photo. */
export function initialOf(user: ShellUser): string {
  return (user.name ?? user.email ?? "?").trim().charAt(0).toUpperCase() || "?";
}
