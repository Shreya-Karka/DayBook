"use client";

import { useId, useMemo, useState } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { inputClass } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { useWorkspaceTickets } from "@/features/tickets/hooks/useWorkspaceTickets";
import { PRIORITY_STYLE, STATUS_DOT } from "@/features/tickets/ticket.format";
import { STATUS_LABEL, type TicketDto } from "@/features/tickets/ticket.types";
import { searchTickets } from "../shortcuts";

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
    ? "Tickets didn't load. Check your connection and try again."
    : isLoading
      ? "Loading tickets…"
      : results.length === 0
        ? query.trim()
          ? `No ticket matches “${query.trim()}”.`
          : "No open tickets yet."
        : `${results.length} ${results.length === 1 ? "ticket" : "tickets"}`;

  return (
    <Dialog open title="Find a ticket" onClose={onClose}>
      <input
        autoFocus
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
        }}
        onKeyDown={onKeyDown}
        role="combobox"
        aria-label="Ticket key or words from the title"
        aria-expanded={results.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={current ? `${listId}-${current.id}` : undefined}
        placeholder="WRK-12, or words from the title"
        className={inputClass}
      />
      <p aria-live="polite" className="text-faint mt-2 text-xs">
        {status}
      </p>
      <ul id={listId} role="listbox" aria-label="Matching tickets" className="mt-2 flex flex-col">
        {results.map((t) => (
          // Focus stays in the box: the arrow keys pick a row, a click picks one too.
          <li
            key={t.id}
            id={`${listId}-${t.id}`}
            role="option"
            aria-selected={t.id === current?.id}
            onMouseMove={() => setActive(results.indexOf(t))}
            onClick={() => onPick(t)}
            className={cn(
              "flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm",
              t.id === current?.id && "bg-surface-2",
            )}
          >
            <span
              aria-hidden
              className={cn("size-3 shrink-0 rounded-full", STATUS_DOT[t.status])}
            />
            <span className="text-faint w-16 shrink-0 text-xs font-medium">{t.key}</span>
            <span
              className={cn(
                "min-w-0 flex-1 truncate",
                t.status === "DONE" && "text-muted line-through",
              )}
            >
              {t.title}
            </span>
            <span className="sr-only">{STATUS_LABEL[t.status]}</span>
            <span
              aria-hidden
              className={cn("size-2 shrink-0 rounded-full", PRIORITY_STYLE[t.priority].dot)}
            />
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
