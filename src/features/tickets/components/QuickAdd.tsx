"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Kbd } from "@/components/ui/Kbd";
import { cn } from "@/lib/cn";
import { ApiError } from "@/lib/http-client";
import { formatDuration, formatTime } from "@/lib/dates";
import type { T } from "@/i18n/translate";
import { parseQuickAdd, toTicketInput } from "@/features/scheduling/quick-add";
import { ADD_PARAM } from "@/features/shortcuts/shortcut-events";
import { ticketApi } from "../ticket.api";
import { dueLabel, PRIORITY_STYLE, relativeDay } from "../ticket.format";
import type { TicketDto } from "../ticket.types";
import { useTranslations } from "next-intl";
import { useFormats } from "@/features/settings/hooks/useFormats";

/** "Due today", "Due tomorrow" or "Due Tue, Dec 15" for a chip. */
function dueChip(dueDate: string, t: T, locale: string): string {
  return dueLabel({ dueDate, status: "TODO" }, t, undefined, locale)?.text ?? "";
}

/**
 * One line to add work, typed like a sentence:
 * "Prep interview tomorrow 4pm 90m p1". As you type, small chips show how
 * the line was understood, so nothing surprises you when you press Enter.
 * Press C (or N) anywhere on the page to jump here: the shortcut lives in
 * KeyboardShortcuts, which finds this box by its data-quick-add mark.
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
  const t = useTranslations();
  const { locale } = useFormats();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // "C" on a screen with no quick add brings you to Today with ?add=1 (DB-38).
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(ADD_PARAM)) return;
    inputRef.current?.focus();
    url.searchParams.delete(ADD_PARAM);
    window.history.replaceState(null, "", url.toString());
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
      onError(err instanceof ApiError && err.message ? err.message : t("errors.didntSave"));
    } finally {
      setBusy(false);
    }
  }

  const chips: { label: string; className?: string }[] = [];
  if (draft?.priority) {
    chips.push({
      label: t(`tickets.priority.${draft.priority}`),
      className: PRIORITY_STYLE[draft.priority].pill,
    });
  }
  if (draft?.scheduledStart) {
    const start = new Date(draft.scheduledStart);
    chips.push({
      label: t("tickets.history.when", {
        day: relativeDay(start, t, undefined, locale),
        time: formatTime(start, locale),
      }),
    });
  } else if (draft?.dueDate) {
    chips.push({ label: dueChip(draft.dueDate, t, locale) });
  }
  if (draft?.durationMinutes) chips.push({ label: formatDuration(draft.durationMinutes, locale) });

  return (
    <div className="border-line bg-surface shadow-card focus-within:border-accent focus-within:ring-accent rounded-2xl border transition-colors focus-within:ring-2">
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
          aria-label={t("tickets.quickAdd.label")}
          data-quick-add=""
          aria-describedby="quick-add-hint"
          placeholder={t("tickets.quickAdd.placeholder")}
          className="placeholder:text-faint h-14 min-w-0 flex-1 bg-transparent text-[16px] outline-none"
        />
        <span className="hidden sm:inline-flex" title={t("tickets.quickAdd.jump")}>
          <Kbd>C</Kbd>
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
            {busy ? t("tickets.quickAdd.adding") : t("tickets.quickAdd.enter")}
          </span>
        </div>
      ) : (
        <span id="quick-add-hint" className="sr-only">
          {t("tickets.quickAdd.hint")}
        </span>
      )}
    </div>
  );
}
