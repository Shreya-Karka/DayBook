import type { TicketDto } from "@/features/tickets/ticket.types";

/**
 * Keyboard shortcuts (DB-38). Plain functions with no React or browser in
 * them, so the rules are tested on their own; KeyboardShortcuts wires them up.
 */

export type ShortcutAction = "create" | "search" | "today" | "board" | "week" | "help";

export interface ShortcutInfo {
  /** Keys as they are printed on the keyboard. Shift, Enter and Esc are translated. */
  keys: string[];
}

/** Keys that work on every screen. N stays as a second key for "add", as before. */
export const GLOBAL_SHORTCUTS: (ShortcutInfo & { action: ShortcutAction })[] = [
  { keys: ["C"], action: "create" },
  { keys: ["/"], action: "search" },
  { keys: ["T"], action: "today" },
  { keys: ["B"], action: "board" },
  { keys: ["W"], action: "week" },
  { keys: ["?"], action: "help" },
];

export type ScreenShortcut =
  | "boardMove"
  | "calendarTime"
  | "calendarDay"
  | "calendarLength"
  | "open"
  | "close";
export type ShortcutPlace = "board" | "calendar" | "boardAndCalendar" | "anywhere";

/**
 * Keys that already worked on one screen, listed in the help so people find
 * them. The words are under "shortcuts.screen" and "shortcuts.where".
 */
export const SCREEN_SHORTCUTS: (ShortcutInfo & { id: ScreenShortcut; where: ShortcutPlace })[] = [
  { id: "boardMove", where: "board", keys: ["←", "→"] },
  { id: "calendarTime", where: "calendar", keys: ["↑", "↓"] },
  { id: "calendarDay", where: "calendar", keys: ["←", "→"] },
  { id: "calendarLength", where: "calendar", keys: ["Shift", "↑", "↓"] },
  { id: "open", where: "boardAndCalendar", keys: ["Enter"] },
  { id: "close", where: "anywhere", keys: ["Esc"] },
];

const KEY_ACTION: Record<string, ShortcutAction> = {
  c: "create",
  n: "create",
  "/": "search",
  t: "today",
  b: "board",
  w: "week",
  "?": "help",
};

export interface KeyPress {
  key: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  /** Held down: one press, one action. */
  repeat?: boolean;
  /** Typing with an input method (Japanese, Chinese and so on). */
  isComposing?: boolean;
  /** Focus is in a box that takes text. */
  typing: boolean;
  /** A dialog or the ticket panel is open: its own keys come first. */
  dialogOpen: boolean;
}

/**
 * Which shortcut a key press means, or null. Nothing fires while typing, in
 * a dialog, with Ctrl, Cmd or Alt (those belong to the browser), or while a
 * key is held down. Shift is allowed, because "?" needs it, and so a capital
 * letter from Caps Lock still works.
 */
export function shortcutFor(press: KeyPress): ShortcutAction | null {
  if (press.typing || press.dialogOpen || press.repeat || press.isComposing) return null;
  if (press.metaKey || press.ctrlKey || press.altKey) return null;
  const key = press.key.length === 1 ? press.key.toLowerCase() : press.key;
  return KEY_ACTION[key] ?? null;
}

/** Input types that don't take text, so a letter typed there is free for a shortcut. */
const NON_TEXT_INPUTS = new Set([
  "button",
  "checkbox",
  "color",
  "file",
  "image",
  "radio",
  "range",
  "reset",
  "submit",
]);

/** True when focus is somewhere that takes typed text. */
export function isTypingTarget(
  el: { tagName?: string; type?: string; isContentEditable?: boolean } | null | undefined,
): boolean {
  if (!el) return false;
  if (el.isContentEditable) return true;
  const tag = el.tagName?.toUpperCase();
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag === "INPUT") return !NON_TEXT_INPUTS.has((el.type ?? "text").toLowerCase());
  return false;
}

/**
 * Tickets that match what was typed in Find a ticket, best first. Matches the
 * key ("WRK-12", or just "12") and every word of the title. With nothing
 * typed, shows the most recently changed work that isn't done.
 */
export function searchTickets(tickets: TicketDto[], query: string, limit = 8): TicketDto[] {
  const q = query.trim().toLowerCase();
  const recent = (a: TicketDto, b: TicketDto) => b.updatedAt.localeCompare(a.updatedAt);

  if (!q) {
    return tickets
      .filter((t) => t.status !== "DONE")
      .sort(recent)
      .slice(0, limit);
  }

  const words = q.split(/\s+/);
  const scored: { t: TicketDto; score: number }[] = [];
  for (const t of tickets) {
    const key = t.key.toLowerCase();
    const title = t.title.toLowerCase();
    let score: number | null = null;
    if (key === q || (/^\d+$/.test(q) && t.number === Number(q))) score = 0;
    else if (key.startsWith(q)) score = 1;
    else if (title.startsWith(q)) score = 2;
    else if (words.every((w) => title.includes(w) || key.includes(w))) score = 3;
    if (score !== null) scored.push({ t, score });
  }
  return scored
    .sort(
      (a, b) =>
        a.score - b.score ||
        Number(a.t.status === "DONE") - Number(b.t.status === "DONE") ||
        recent(a.t, b.t),
    )
    .slice(0, limit)
    .map((s) => s.t);
}
