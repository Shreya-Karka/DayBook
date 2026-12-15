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
  /** Its name, under "nav" in messages/<lang>.json. */
  name: "today" | "tickets" | "board" | "calendar" | "review" | "settings";
  icon: IconName;
}

/**
 * The screens in the top menu. Today is the workspace home (DB-33), Board
 * came with DB-34, Calendar with DB-35 and Review with DB-201. Every screen lives under /app/[workspaceId]
 * so the menu needs no other state.
 */
export const NAV_ITEMS: NavItem[] = [
  { segment: "", name: "today", icon: "today" },
  { segment: "tickets", name: "tickets", icon: "list" },
  { segment: "board", name: "board", icon: "board" },
  { segment: "calendar", name: "calendar", icon: "calendar" },
  { segment: "review", name: "review", icon: "review" },
  { segment: "settings", name: "settings", icon: "settings" },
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
