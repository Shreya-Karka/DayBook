"use client";

import { useTranslations } from "next-intl";
import { useFormats } from "@/features/settings/hooks/useFormats";
import { useEffect, useMemo } from "react";
import useSWR from "swr";
import { CALENDAR_REFRESH_MS, type BusyResponseDto } from "@/features/calendar/calendar.types";
import { Icon } from "@/components/ui/Icon";
import { fetcher } from "@/lib/http-client";
import { dayLoadsKey, type DayLoadsDto } from "@/features/scheduling/scheduling.types";
import { PriorityDot } from "@/features/tickets/components/PriorityPill";
import type { TicketDto } from "@/features/tickets/ticket.types";
import { attentionList } from "../warnings";
import { clashNote, dayLoadWarning, overdueReason } from "../warnings.format";
import { DAY_MS, fromDayKey, startOfDay, toDayKey } from "@/lib/dates";

/** How far ahead to look for meetings that clash with planned work (DB-40). */
const CLASH_DAYS = 14;

/** GET /api/calendar/busy from the start of today for two weeks. Same key all day. */
export function clashBusyKey(today: string) {
  const from = startOfDay(fromDayKey(today));
  const to = new Date(from.getTime() + CLASH_DAYS * DAY_MS);
  return `/api/calendar/busy?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`;
}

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
  const t = useTranslations();
  const { locale } = useFormats();
  const now = new Date();
  // Meetings for the next two weeks, so planned work that now clashes with a
  // new meeting gets a warning (DB-40). Read again every few minutes.
  const { data: busy } = useSWR<BusyResponseDto>(clashBusyKey(toDayKey(now)), fetcher, {
    refreshInterval: CALENDAR_REFRESH_MS,
  });
  const { overdue, needsTime, clashes } = attentionList(tickets, now, busy?.busy ?? []);

  // How full each day is comes from the server (it knows all workspaces and
  // the calendar). Ask again whenever a ticket changes.
  const { data: loads, mutate } = useSWR<DayLoadsDto>(dayLoadsKey, fetcher, {
    refreshInterval: CALENDAR_REFRESH_MS,
  });
  const version = useMemo(() => tickets.map((t) => `${t.id}:${t.updatedAt}`).join("|"), [tickets]);
  useEffect(() => {
    void mutate();
  }, [version, mutate]);

  const dayLines = (loads?.days ?? [])
    .map((d) => dayLoadWarning(d, loads!.timeZone, t, now, locale))
    .filter((line): line is string => line !== null);

  if (
    overdue.length === 0 &&
    needsTime.length === 0 &&
    clashes.length === 0 &&
    dayLines.length === 0
  )
    return null;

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
        {t("warnings.title")}
      </h2>
      <ul className="mt-2 flex flex-col gap-0.5">
        {overdue.slice(0, SHOW).map((x) => (
          <TicketLine
            key={x.id}
            ticket={x}
            note={overdueReason(x, t, now, locale)}
            onOpen={onOpen}
          />
        ))}
        <More
          text={t("warnings.moreOverdue", { count: overdue.length - SHOW })}
          show={overdue.length > SHOW}
        />
        {needsTime.slice(0, SHOW).map((x) => (
          <TicketLine key={x.id} ticket={x} note={t("warnings.urgentNoTime")} onOpen={onOpen} />
        ))}
        <More
          text={t("warnings.moreUrgent", { count: needsTime.length - SHOW })}
          show={needsTime.length > SHOW}
        />
        {clashes.slice(0, SHOW).map(({ ticket, meeting }) => (
          <TicketLine
            key={ticket.id}
            ticket={ticket}
            note={clashNote(meeting, t, locale)}
            onOpen={onOpen}
          />
        ))}
        <More
          text={t("warnings.moreClashes", { count: clashes.length - SHOW })}
          show={clashes.length > SHOW}
        />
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
      >
        <PriorityDot priority={ticket.priority} />
        <span className="text-faint w-14 shrink-0 font-mono text-xs">{ticket.key}</span>
        <span className="min-w-0 flex-1 truncate font-medium">{ticket.title}</span>
        <span className="text-urgent shrink-0 text-xs font-medium">{note}</span>
      </button>
    </li>
  );
}

function More({ text, show }: { text: string; show: boolean }) {
  if (!show) return null;
  return <li className="text-muted px-2 py-1 text-xs">{text}</li>;
}
