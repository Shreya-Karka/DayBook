"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Kbd } from "@/components/ui/Kbd";
import { cn } from "@/lib/cn";
import { ApiError } from "@/lib/http-client";
import { formatDuration, formatRelativeDay, formatTime, fromDayKey } from "@/lib/dates";
import { parseQuickAdd, toTicketInput } from "@/features/scheduling/quick-add";
import { ticketApi } from "../ticket.api";
import { PRIORITY_STYLE } from "../ticket.format";
import { PRIORITY_LABEL, type TicketDto } from "../ticket.types";

/** "today", "tomorrow" or "Tue, Dec 15", to read well after "Due". */
function dueWord(day: Date): string {
  const label = formatRelativeDay(day);
  return label === "Today" || label === "Tomorrow" ? label.toLowerCase() : label;
}

/** True when the key press happened while typing somewhere else. */
function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

/**
 * One line to add work, typed like a sentence:
 * "Prep interview tomorrow 4pm 90m p1". As you type, small chips show how
 * the line was understood, so nothing surprises you when you press Enter.
 * Press N anywhere on the page to jump here.
 */
export function QuickAdd({
  workspaceId,
  onCreated,
  onError,
}: {
  workspaceId: string;
  onCreated: (ticket: TicketDto) => void;
  onError: (message: string) => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "n" && e.key !== "N") return;
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      if (document.querySelector("[role='dialog']")) return;
      e.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const draft = useMemo(() => {
    if (!text.trim()) return null;
    const now = new Date();
    return toTicketInput(parseQuickAdd(text, now), now);
  }, [text]);

  async function submit() {
    if (!draft || busy) return;
    setBusy(true);
    try {
      // Parse again at the moment of saving, so "4pm" means the right day.
      const now = new Date();
      const created = await ticketApi.create(
        workspaceId,
        toTicketInput(parseQuickAdd(text, now), now),
      );
      setText("");
      onCreated(created);
    } catch (err) {
      onError(err instanceof ApiError ? err.message : "That didn't save. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const chips: { label: string; className?: string }[] = [];
  if (draft?.priority) {
    chips.push({
      label: PRIORITY_LABEL[draft.priority],
      className: PRIORITY_STYLE[draft.priority].pill,
    });
  }
  if (draft?.scheduledStart) {
    const start = new Date(draft.scheduledStart);
    chips.push({ label: `${formatRelativeDay(start)} ${formatTime(start)}` });
  } else if (draft?.dueDate) {
    chips.push({ label: `Due ${dueWord(fromDayKey(draft.dueDate))}` });
  }
  if (draft?.durationMinutes) chips.push({ label: formatDuration(draft.durationMinutes) });

  return (
    <div className="border-line bg-surface shadow-card focus-within:border-accent rounded-2xl border transition-colors">
      <div className="flex items-center gap-3 px-4">
        <Icon name="plus" className="text-faint shrink-0" />
        <input
          ref={inputRef}
          value={text}
          disabled={busy}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void submit();
            }
            if (e.key === "Escape") {
              e.preventDefault(); // clears the box only; an open ticket panel stays open
              setText("");
              e.currentTarget.blur();
            }
          }}
          aria-label="Add work"
          aria-describedby="quick-add-hint"
          placeholder="Add work… try “Prep interview tomorrow 4pm 90m p1”"
          className="placeholder:text-faint h-14 min-w-0 flex-1 bg-transparent text-[16px] outline-none"
        />
        <span className="hidden sm:inline-flex" title="Press N to jump here">
          <Kbd>N</Kbd>
        </span>
      </div>
      {draft ? (
        <div
          className="border-line flex flex-wrap items-center gap-1.5 border-t px-4 py-2 text-xs"
          aria-live="polite"
        >
          <span className="text-ink mr-1 font-semibold">{draft.title}</span>
          {chips.map((c) => (
            <span
              key={c.label}
              className={cn(
                "bg-surface-2 text-muted rounded-full px-2 py-0.5 font-medium",
                c.className,
              )}
            >
              {c.label}
            </span>
          ))}
          <span id="quick-add-hint" className="text-faint ml-auto">
            {busy ? "Adding…" : "Enter to add"}
          </span>
        </div>
      ) : (
        <span id="quick-add-hint" className="sr-only">
          Type a title. You can add a day, a time, a length like 30m and an urgency like p1.
        </span>
      )}
    </div>
  );
}
