"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { workspaceHref } from "@/features/shell/shell.types";
import type { TicketDto } from "@/features/tickets/ticket.types";
import {
  ADD_PARAM,
  CALENDAR_WEEK_EVENT,
  OPEN_TICKET_EVENT,
  QUICK_ADD_ATTR,
  SHOW_SHORTCUTS_EVENT,
  type OpenTicketDetail,
} from "../shortcut-events";
import { isTypingTarget, shortcutFor, type ShortcutAction } from "../shortcuts";
import { ShortcutsHelp } from "./ShortcutsHelp";
import { TicketSearch } from "./TicketSearch";

/** Same key the Calendar keeps its view under. */
const CALENDAR_MODE_STORAGE = "daybook.calendar.mode";

/**
 * The keys that work on every signed-in screen (DB-38): C add, / find,
 * T Today, B Board, W Calendar week, ? the list. Lives once in the app shell.
 */
export function KeyboardShortcuts({ workspaceId }: { workspaceId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [helpOpen, setHelpOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const go = (segment: string) => {
      const href = workspaceHref(workspaceId, segment);
      if (window.location.pathname !== href) router.push(href);
    };

    const run: Record<ShortcutAction, () => void> = {
      create: () => {
        const box = document.querySelector<HTMLInputElement>(`[${QUICK_ADD_ATTR}]`);
        if (box) box.focus();
        else router.push(`${workspaceHref(workspaceId, "")}?${ADD_PARAM}=1`);
      },
      search: () => setSearchOpen(true),
      today: () => go(""),
      board: () => go("board"),
      week: () => {
        try {
          localStorage.setItem(CALENDAR_MODE_STORAGE, "week");
        } catch {
          // Private mode: the Calendar still hears the event below.
        }
        window.dispatchEvent(new Event(CALENDAR_WEEK_EVENT));
        go("calendar");
      },
      help: () => setHelpOpen(true),
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const action = shortcutFor({
        key: e.key,
        metaKey: e.metaKey,
        ctrlKey: e.ctrlKey,
        altKey: e.altKey,
        repeat: e.repeat,
        isComposing: e.isComposing,
        typing: isTypingTarget(e.target instanceof HTMLElement ? e.target : null),
        dialogOpen: document.querySelector("[role='dialog']") !== null,
      });
      if (!action) return;
      e.preventDefault(); // so "/" doesn't open the browser's quick find
      run[action]();
    };
    const showHelp = () => setHelpOpen(true);

    window.addEventListener("keydown", onKey);
    window.addEventListener(SHOW_SHORTCUTS_EVENT, showHelp);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(SHOW_SHORTCUTS_EVENT, showHelp);
    };
  }, [router, workspaceId]);

  function openTicket(t: TicketDto) {
    setSearchOpen(false);
    // Settings has no ticket panel, so open it on Tickets instead.
    const onSettings = pathname.startsWith(workspaceHref(workspaceId, "settings"));
    if (onSettings) {
      router.push(`${workspaceHref(workspaceId, "tickets")}?ticket=${encodeURIComponent(t.key)}`);
      return;
    }
    // Wait a frame so the search box has gone before the panel takes focus.
    requestAnimationFrame(() =>
      window.dispatchEvent(
        new CustomEvent<OpenTicketDetail>(OPEN_TICKET_EVENT, { detail: { key: t.key } }),
      ),
    );
  }

  return (
    <>
      <ShortcutsHelp open={helpOpen} onClose={() => setHelpOpen(false)} />
      {searchOpen && (
        <TicketSearch
          workspaceId={workspaceId}
          onClose={() => setSearchOpen(false)}
          onPick={openTicket}
        />
      )}
    </>
  );
}
