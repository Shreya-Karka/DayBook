"use client";

import { useId, useMemo, useState } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { inputClass } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { useWorkspaceTickets } from "@/features/tickets/hooks/useWorkspaceTickets";
import { PRIORITY_STYLE, STATUS_DOT } from "@/features/tickets/ticket.format";
import type { TicketDto } from "@/features/tickets/ticket.types";
import { searchTickets } from "../shortcuts";
import { useTranslations } from "next-intl";

/**
 * Find a ticket by its key or words from its title (DB-38). Opened with "/".
 * Up and Down pick a result and Enter opens it.
 */
export function TicketSearch({
  workspaceId,
  onClose,
  onPick,
}: {
  workspaceId: string;
  onClose: () => void;
  onPick: (ticket: TicketDto) => void;
}) {
  const t = useTranslations("shortcuts.search");
  const tt = useTranslations("tickets");
  const { tickets, isLoading, error } = useWorkspaceTickets(workspaceId);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const results = useMemo(() => searchTickets(tickets, query), [tickets, query]);
  const listId = useId();
  const current = results[Math.min(active, results.length - 1)];

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (results.length === 0) return;
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (Math.min(i, results.length - 1) + step + results.length) % results.length);
    } else if (e.key === "Enter" && current) {
      e.preventDefault();
      onPick(current);
    }
  }

  const status = error
    ? t("failed")
    : isLoading
      ? t("loading")
      : results.length === 0
        ? query.trim()
          ? t("noMatch", { query: query.trim() })
          : t("noTickets")
        : t("count", { count: results.length });

  return (
    <Dialog open title={t("title")} onClose={onClose}>
      <input
        autoFocus
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
        }}
        onKeyDown={onKeyDown}
        role="combobox"
        aria-label={t("label")}
        aria-expanded={results.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={current ? `${listId}-${current.id}` : undefined}
        placeholder={t("placeholder")}
        className={inputClass}
      />
      <p aria-live="polite" className="text-faint mt-2 text-xs">
        {status}
      </p>
      <ul id={listId} role="listbox" aria-label={t("results")} className="mt-2 flex flex-col">
        {results.map((ticket) => (
          // Focus stays in the box: the arrow keys pick a row, a click picks one too.
          <li
            key={ticket.id}
            id={`${listId}-${ticket.id}`}
            role="option"
            aria-selected={ticket.id === current?.id}
            onMouseMove={() => setActive(results.indexOf(ticket))}
            onClick={() => onPick(ticket)}
            className={cn(
              "flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm",
              ticket.id === current?.id && "bg-surface-2",
            )}
          >
            <span
              aria-hidden
              className={cn("size-3 shrink-0 rounded-full", STATUS_DOT[ticket.status])}
            />
            <span className="text-faint w-16 shrink-0 text-xs font-medium">{ticket.key}</span>
            <span
              className={cn(
                "min-w-0 flex-1 truncate",
                ticket.status === "DONE" && "text-muted line-through",
              )}
            >
              {ticket.title}
            </span>
            <span className="sr-only">{tt(`status.${ticket.status}`)}</span>
            <span
              aria-hidden
              className={cn("size-2 shrink-0 rounded-full", PRIORITY_STYLE[ticket.priority].dot)}
            />
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
