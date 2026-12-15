"use client";

import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { fetcher } from "@/lib/http-client";
import { formatDay, formatDuration, fromDayKey } from "@/lib/dates";
import { PlanDialog } from "@/features/scheduling/components/PlanDialog";
import { formatTimeRange } from "@/features/scheduling/scheduling.format";
import { todayKey, type TodayDto } from "@/features/scheduling/scheduling.types";
import { PriorityDot } from "@/features/tickets/components/PriorityPill";
import { QuickAdd } from "@/features/tickets/components/QuickAdd";
import { TicketPanelHost } from "@/features/tickets/components/TicketPanelHost";
import { useWorkspaceTickets } from "@/features/tickets/hooks/useWorkspaceTickets";
import { useOpenTicket } from "@/features/tickets/hooks/useOpenTicket";
import { STATUS_DOT } from "@/features/tickets/ticket.format";
import type { TicketDto } from "@/features/tickets/ticket.types";
import { movedTimes, overdueReason } from "@/features/warnings/warnings.format";
import {
  greeting,
  isHappeningNow,
  needsADecision,
  needsATime,
  progress,
  todayRows,
  type TodayRow,
} from "../today";
import { DayLoadBar } from "./DayLoadBar";
import { WeekLoad } from "./WeekLoad";

/** Items shown per list before "and N more". */
const SHOW = 5;

/**
 * The Today screen (DB-33), the workspace home. Three questions, top to
 * bottom: what does my day look like, what needs a time or a decision, and
 * how full is the week. Tickets come from the same cache as the Tickets
 * screen; meetings and day loads come from /api/me/today, which is asked
 * again whenever a ticket changes.
 */
export function TodayScreen({
  workspaceId,
  userName,
}: {
  workspaceId: string;
  userName: string | null;
}) {
  const data = useWorkspaceTickets(workspaceId);
  const { tickets, error, isLoading, add, update, onPlanned } = data;
  const toast = useToast();
  const [openId, setOpenId] = useOpenTicket(data);
  const [planning, setPlanning] = useState(false);

  const {
    data: today,
    error: todayError,
    mutate: refreshToday,
  } = useSWR<TodayDto>(todayKey, fetcher);
  const version = useMemo(() => tickets.map((t) => `${t.id}:${t.updatedAt}`).join("|"), [tickets]);
  useEffect(() => {
    void refreshToday();
  }, [version, refreshToday]);

  const now = new Date();
  // Until the server says which time zone is theirs, show no clock-based words,
  // so the server's render and the browser's first render match.
  const timeZone = today?.timeZone ?? "UTC";
  const rows = useMemo(
    () => (today ? todayRows(tickets, today.meetings, today.day, today.timeZone) : []),
    [tickets, today],
  );
  const { planned, done } = progress(rows);
  const unplanned = needsATime(tickets);
  const decisions = needsADecision(tickets, now);
  const loading = isLoading || (!today && !todayError);

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section className="flex min-w-0 flex-col gap-5" aria-labelledby="today-title">
        <div>
          <h1 id="today-title" className="font-display text-3xl font-bold tracking-tight">
            {today ? greeting(now, timeZone, userName) : "Today"}
          </h1>
          <p className="text-muted mt-1 text-sm">
            {loading
              ? "Getting your day ready…"
              : planned === 0
                ? "Nothing planned for today yet."
                : `${planned} planned today, ${done} done.`}
          </p>
        </div>

        {today?.week[0] && <DayLoadBar load={today.week[0]} />}

        <QuickAdd
          workspaceId={workspaceId}
          onCreated={(t) => {
            void add(t);
            toast({
              message: `Added ${t.key}`,
              action: { label: "Open", onClick: () => setOpenId(t.id) },
            });
          }}
          onError={(message) => toast({ message, tone: "error" })}
        />

        <h2 className="font-display text-lg font-bold">Today&apos;s plan</h2>
        {error || todayError ? (
          <div role="alert" className="bg-urgent-soft text-urgent rounded-2xl px-5 py-4 text-sm">
            Your day didn&apos;t load. Check your connection and refresh the page.
          </div>
        ) : loading ? (
          <div className="flex flex-col gap-2" aria-busy="true" aria-label="Loading your day">
            {[0, 1, 2].map((i) => (
              <div key={i} className="bg-surface-2 h-14 animate-pulse rounded-2xl" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <p className="border-line text-muted rounded-2xl border border-dashed px-5 py-8 text-center text-sm">
            Your day is clear. Add work above, or give a time to something from &ldquo;Needs a
            time&rdquo;.
          </p>
        ) : (
          <ol className="flex flex-col gap-2" aria-label="Today's plan">
            {rows.map((r) =>
              r.kind === "meeting" ? (
                <MeetingRow key={`m-${r.start}`} row={r} timeZone={timeZone} />
              ) : (
                <PlannedRow
                  key={r.ticket.id}
                  row={r}
                  now={now}
                  timeZone={timeZone}
                  onOpen={() => setOpenId(r.ticket.id)}
                  onStatus={(status) => void update(r.ticket, { status })}
                />
              ),
            )}
          </ol>
        )}
        {today && today.calendar !== "connected" && (
          <p className="text-faint text-xs">
            {today.calendar === "not_connected"
              ? "Meetings aren't shown until you connect your calendar."
              : today.calendar === "reconnect_needed"
                ? "Your calendar needs connecting again, so meetings aren't shown."
                : "Your calendar didn't answer, so meetings aren't shown right now."}
          </p>
        )}
      </section>

      <aside className="flex flex-col gap-6">
        <Panel
          title="Needs a time"
          icon="clock"
          count={unplanned.length}
          action={
            unplanned.length > 0 ? (
              <Button size="sm" onClick={() => setPlanning(true)}>
                <Icon name="sparkle" size={14} />
                Plan it for me
              </Button>
            ) : undefined
          }
        >
          {unplanned.length === 0 ? (
            <p className="text-muted text-sm">No urgent work is waiting for a time.</p>
          ) : (
            <ul className="flex flex-col gap-0.5">
              {unplanned.slice(0, SHOW).map((t) => (
                <Line
                  key={t.id}
                  ticket={t}
                  note={t.dueDate ? `Due ${dueWords(t.dueDate)}` : "No time yet"}
                  onOpen={setOpenId}
                />
              ))}
              <More count={unplanned.length - SHOW} />
            </ul>
          )}
        </Panel>

        <Panel
          title="Needs a decision"
          icon="flag"
          count={decisions.overdue.length + decisions.movedOften.length}
        >
          {decisions.overdue.length + decisions.movedOften.length === 0 ? (
            <p className="text-muted text-sm">Nothing is late and nothing keeps moving. Nice.</p>
          ) : (
            <ul className="flex flex-col gap-0.5">
              {decisions.overdue.slice(0, SHOW).map((t) => (
                <Line
                  key={t.id}
                  ticket={t}
                  note={overdueReason(t, now)}
                  tone="urgent"
                  onOpen={setOpenId}
                />
              ))}
              <More count={decisions.overdue.length - SHOW} />
              {decisions.movedOften.slice(0, SHOW).map((t) => (
                <Line
                  key={t.id}
                  ticket={t}
                  note={`${movedTimes(t.rescheduleCount)}. Split it up?`}
                  onOpen={setOpenId}
                />
              ))}
              <More count={decisions.movedOften.length - SHOW} />
            </ul>
          )}
        </Panel>

        {today && (
          <Panel title="Your week" icon="calendar">
            <WeekLoad week={today.week} today={today.day} timeZone={today.timeZone} />
          </Panel>
        )}
      </aside>

      <PlanDialog
        workspaceId={workspaceId}
        open={planning}
        onClose={() => setPlanning(false)}
        onPlanned={onPlanned}
      />
      <TicketPanelHost data={data} openId={openId} onOpen={setOpenId} />
    </div>
  );
}

/** "Dec 18" for a due day. */
const dueWords = (day: string) => formatDay(fromDayKey(day));

function MeetingRow({ row, timeZone }: { row: TodayRow; timeZone: string }) {
  return (
    <li className="busy-hatch text-muted flex items-center gap-4 rounded-2xl px-4 py-3 text-sm">
      <Icon name="calendar" size={16} className="shrink-0" />
      <span>Busy on your calendar, {formatTimeRange(row, timeZone)}</span>
    </li>
  );
}

function PlannedRow({
  row,
  now,
  timeZone,
  onOpen,
  onStatus,
}: {
  row: Extract<TodayRow, { kind: "ticket" }>;
  now: Date;
  timeZone: string;
  onOpen: () => void;
  onStatus: (status: TicketDto["status"]) => void;
}) {
  const t = row.ticket;
  const done = t.status === "DONE";
  const live = isHappeningNow(row, now);
  const time = new Intl.DateTimeFormat(undefined, {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(row.start));
  return (
    <li
      className={cn(
        "bg-surface shadow-card flex items-center gap-3 rounded-2xl border px-4 py-3",
        live ? "border-accent" : "border-line",
      )}
    >
      <span className="text-muted w-16 shrink-0 text-sm tabular-nums">
        {time}
        <span className="text-faint block text-xs">{formatDuration(t.durationMinutes)}</span>
      </span>
      <button
        type="button"
        onClick={onOpen}
        className="min-h-11 min-w-0 flex-1 text-left"
        aria-label={`Open ${t.key}: ${t.title}`}
      >
        <span className="flex items-center gap-2">
          <PriorityDot priority={t.priority} />
          <span className={cn("truncate font-medium", done && "text-muted line-through")}>
            {t.title}
          </span>
        </span>
        <span className="text-faint text-xs">
          {t.key}
          {live && <span className="text-ink ml-2 font-semibold">Happening now</span>}
        </span>
      </button>
      {t.status === "TODO" && (
        <Button
          size="sm"
          variant="ghost"
          aria-label={`Start ${t.key}`}
          onClick={() => onStatus("IN_PROGRESS")}
        >
          <Icon name="play" size={14} />
          <span className="hidden sm:inline">Start</span>
        </Button>
      )}
      <button
        type="button"
        aria-label={done ? `Mark ${t.key} not done` : `Mark ${t.key} done`}
        title={done ? "Mark not done" : "Mark done"}
        onClick={() => onStatus(done ? "TODO" : "DONE")}
        className={cn(
          "grid size-11 shrink-0 place-items-center rounded-full transition hover:scale-105 sm:size-8",
          STATUS_DOT[t.status],
        )}
      >
        {done && <Icon name="check" size={14} className="text-white" />}
      </button>
    </li>
  );
}

function Panel({
  title,
  icon,
  count,
  action,
  children,
}: {
  title: string;
  icon: "clock" | "flag" | "calendar";
  count?: number;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-surface shadow-card rounded-3xl p-5" aria-label={title}>
      <div className="mb-3 flex items-center gap-2">
        <h2 className="font-display flex items-center gap-2 text-lg font-bold">
          <Icon name={icon} size={18} />
          {title}
        </h2>
        {count !== undefined && count > 0 && (
          <span className="bg-urgent-soft text-urgent rounded-full px-2 py-0.5 text-xs font-semibold">
            {count}
          </span>
        )}
        {action && <span className="ml-auto">{action}</span>}
      </div>
      {children}
    </section>
  );
}

function Line({
  ticket,
  note,
  tone,
  onOpen,
}: {
  ticket: TicketDto;
  note: string;
  tone?: "urgent";
  onOpen: (id: string) => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(ticket.id)}
        className="hover:bg-surface-2 flex min-h-11 w-full flex-col justify-center rounded-lg px-2 py-1.5 text-left transition sm:min-h-0"
        aria-label={`Open ${ticket.key}: ${ticket.title}. ${note}`}
      >
        <span className="flex items-center gap-2">
          <PriorityDot priority={ticket.priority} />
          <span className="truncate text-sm font-medium">{ticket.title}</span>
        </span>
        <span
          className={cn("text-xs", tone === "urgent" ? "text-urgent font-semibold" : "text-muted")}
        >
          {note}
        </span>
      </button>
    </li>
  );
}

function More({ count }: { count: number }) {
  if (count <= 0) return null;
  return <li className="text-muted px-2 py-1 text-xs">and {count} more</li>;
}
