"use client";

import { useEffect, useMemo } from "react";
import useSWR from "swr";
import { Icon } from "@/components/ui/Icon";
import { fetcher } from "@/lib/http-client";
import { dayLoadsKey, type DayLoadsDto } from "@/features/scheduling/scheduling.types";
import { PriorityDot } from "@/features/tickets/components/PriorityPill";
import type { TicketDto } from "@/features/tickets/ticket.types";
import { attentionList } from "../warnings";
import { dayLoadWarning, overdueReason } from "../warnings.format";

/** Tickets shown per group before "and N more". */
const SHOW = 4;

/**
 * "Needs attention" (DB-32): overdue tickets, urgent tickets with no time,
 * and coming days planned past the workday. Hidden when all is well. Used
 * on the Tickets screen; Today has its own "Needs a time" and "Needs a
 * decision" panels (DB-33).
 */
export function AttentionPanel({
  tickets,
  onOpen,
}: {
  tickets: TicketDto[];
  onOpen: (ticketId: string) => void;
}) {
  const now = new Date();
  const { overdue, needsTime } = attentionList(tickets, now);

  // How full each day is comes from the server (it knows all workspaces and
  // the calendar). Ask again whenever a ticket changes.
  const { data: loads, mutate } = useSWR<DayLoadsDto>(dayLoadsKey, fetcher);
  const version = useMemo(() => tickets.map((t) => `${t.id}:${t.updatedAt}`).join("|"), [tickets]);
  useEffect(() => {
    void mutate();
  }, [version, mutate]);

  const dayLines = (loads?.days ?? [])
    .map((d) => dayLoadWarning(d, loads!.timeZone, now))
    .filter((line): line is string => line !== null);

  if (overdue.length === 0 && needsTime.length === 0 && dayLines.length === 0) return null;

  return (
    <section
      aria-labelledby="attention-title"
      className="border-urgent/25 bg-urgent-soft/40 rounded-2xl border p-3 sm:p-4"
    >
      <h2
        id="attention-title"
        className="text-urgent flex items-center gap-2 px-1 text-sm font-semibold"
      >
        <Icon name="alert" size={16} />
        Needs attention
      </h2>
      <ul className="mt-2 flex flex-col gap-0.5">
        {overdue.slice(0, SHOW).map((t) => (
          <TicketLine key={t.id} ticket={t} note={overdueReason(t, now)} onOpen={onOpen} />
        ))}
        <More count={overdue.length - SHOW} what="overdue" />
        {needsTime.slice(0, SHOW).map((t) => (
          <TicketLine key={t.id} ticket={t} note="Urgent, needs a time" onOpen={onOpen} />
        ))}
        <More count={needsTime.length - SHOW} what="urgent with no time" />
        {dayLines.map((line) => (
          <li key={line} className="text-ink flex items-center gap-2 px-2 py-1.5 text-sm">
            <Icon name="calendar" size={15} className="text-urgent shrink-0" />
            {line}
          </li>
        ))}
      </ul>
    </section>
  );
}

function TicketLine({
  ticket,
  note,
  onOpen,
}: {
  ticket: TicketDto;
  note: string;
  onOpen: (id: string) => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(ticket.id)}
        className="hover:bg-surface flex min-h-11 w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition sm:min-h-0"
        aria-label={`Open ${ticket.key}: ${ticket.title}. ${note}`}
      >
        <PriorityDot priority={ticket.priority} />
        <span className="text-faint w-14 shrink-0 font-mono text-xs">{ticket.key}</span>
        <span className="min-w-0 flex-1 truncate font-medium">{ticket.title}</span>
        <span className="text-urgent shrink-0 text-xs font-medium">{note}</span>
      </button>
    </li>
  );
}

function More({ count, what }: { count: number; what: string }) {
  if (count <= 0) return null;
  return (
    <li className="text-muted px-2 py-1 text-xs">
      and {count} more {what}
    </li>
  );
}
