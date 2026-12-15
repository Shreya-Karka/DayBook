"use client";

import { useTranslations } from "next-intl";
import { useFormats } from "@/features/settings/hooks/useFormats";
import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { CALENDAR_REFRESH_MS } from "@/features/calendar/calendar.types";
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
import { PRIORITY_STYLE, STATUS_DOT } from "@/features/tickets/ticket.format";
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
  const tr = useTranslations();
  const { locale } = useFormats();
  const data = useWorkspaceTickets(workspaceId);
  const { tickets, error, isLoading, add, update, onPlanned } = data;
  const toast = useToast();
  const [openId, setOpenId] = useOpenTicket(data);
  const [planning, setPlanning] = useState(false);

  const {
    data: today,
    error: todayError,
    mutate: refreshToday,
  } = useSWR<TodayDto>(todayKey, fetcher, { refreshInterval: CALENDAR_REFRESH_MS });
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
        <div className="bg-glow border-line flex flex-col gap-5 rounded-3xl border p-5 sm:p-7">
          <div>
            <h1
              id="today-title"
              className="font-display text-3xl font-bold tracking-tight sm:text-4xl"
            >
              {today ? greeting(now, timeZone, tr, userName) : tr("today.title")}
            </h1>
            <p className="text-muted mt-1.5 text-sm sm:text-base">
              {loading
                ? tr("today.gettingReady")
                : planned === 0
                  ? tr("today.nothingPlanned")
                  : tr("today.progress", { planned, done })}
            </p>
          </div>
          {today?.week[0] && <DayLoadBar load={today.week[0]} />}
        </div>

        <QuickAdd
          workspaceId={workspaceId}
          onCreated={(t) => {
            void add(t);
            toast({
              message: tr("tickets.toast.added", { key: t.key }),
              action: { label: tr("common.open"), onClick: () => setOpenId(t.id) },
            });
          }}
          onError={(message) => toast({ message, tone: "error" })}
        />

        <h2 className="font-display text-lg font-bold">{tr("today.plan")}</h2>
        {error || todayError ? (
          <div role="alert" className="bg-urgent-soft text-urgent rounded-2xl px-5 py-4 text-sm">
            {tr("today.failed")}
          </div>
        ) : loading ? (
          <div className="flex flex-col gap-2" aria-busy="true" aria-label={tr("today.loading")}>
            {[0, 1, 2].map((i) => (
              <div key={i} className="bg-surface-2 h-14 animate-pulse rounded-2xl" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="border-line text-muted flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed px-5 py-10 text-center text-sm">
            <span className="bg-sage text-ink grid size-12 place-items-center rounded-2xl">
              <Icon name="sun" size={22} />
            </span>
            <p className="max-w-sm">{tr("today.clear")}</p>
          </div>
        ) : (
          <ol className="flex flex-col gap-2" aria-label={tr("today.plan")}>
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
          <p className="text-faint text-xs">{tr(`today.calendar.${today.calendar}`)}</p>
        )}
      </section>

      <aside className="flex flex-col gap-6">
        <Panel
          title={tr("today.needsTime")}
          icon="clock"
          count={unplanned.length}
          action={
            unplanned.length > 0 ? (
              <Button size="sm" onClick={() => setPlanning(true)}>
                <Icon name="sparkle" size={14} />
                {tr("tickets.list.plan")}
              </Button>
            ) : undefined
          }
        >
          {unplanned.length === 0 ? (
            <p className="text-muted text-sm">{tr("today.noUrgent")}</p>
          ) : (
            <ul className="flex flex-col gap-0.5">
              {unplanned.slice(0, SHOW).map((t) => (
                <Line
                  key={t.id}
                  ticket={t}
                  note={
                    t.dueDate
                      ? tr("today.due", { day: dueWords(t.dueDate, locale) })
                      : tr("today.noTime")
                  }
                  onOpen={setOpenId}
                />
              ))}
              <More count={unplanned.length - SHOW} />
            </ul>
          )}
        </Panel>

        <Panel
          title={tr("today.needsDecision")}
          icon="flag"
          count={decisions.overdue.length + decisions.movedOften.length}
        >
          {decisions.overdue.length + decisions.movedOften.length === 0 ? (
            <p className="text-muted text-sm">{tr("today.allGood")}</p>
          ) : (
            <ul className="flex flex-col gap-0.5">
              {decisions.overdue.slice(0, SHOW).map((t) => (
                <Line
                  key={t.id}
                  ticket={t}
                  note={overdueReason(t, tr, now, locale)}
                  tone="urgent"
                  onOpen={setOpenId}
                />
              ))}
              <More count={decisions.overdue.length - SHOW} />
              {decisions.movedOften.slice(0, SHOW).map((t) => (
                <Line
                  key={t.id}
                  ticket={t}
                  note={tr("today.splitIt", { moved: movedTimes(t.rescheduleCount, tr) })}
                  onOpen={setOpenId}
                />
              ))}
              <More count={decisions.movedOften.length - SHOW} />
            </ul>
          )}
        </Panel>

        {today && (
          <Panel title={tr("today.week")} icon="calendar">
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
const dueWords = (day: string, locale: string) => formatDay(fromDayKey(day), locale);

function MeetingRow({ row, timeZone }: { row: TodayRow; timeZone: string }) {
  const tr = useTranslations();
  const { locale } = useFormats();
  return (
    <li className="busy-hatch text-muted flex items-center gap-4 rounded-2xl px-4 py-3 text-sm">
      <Icon name="calendar" size={16} className="shrink-0" />
      <span>{tr("today.busy", { time: formatTimeRange(row, timeZone, tr, locale) })}</span>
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
  const tr = useTranslations();
  const { locale } = useFormats();
  const t = row.ticket;
  const done = t.status === "DONE";
  const live = isHappeningNow(row, now);
  const time = new Intl.DateTimeFormat(locale, {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(row.start));
  return (
    <li
      className={cn(
        "bg-surface shadow-card relative flex items-center gap-3 overflow-hidden rounded-2xl border py-3 pr-4 pl-5",
        live ? "border-accent ring-accent/40 ring-2" : "border-line",
      )}
    >
      <span
        aria-hidden
        className={cn("absolute inset-y-0 left-0 w-1.5", PRIORITY_STYLE[t.priority].stripe)}
      />
      <span className="text-muted w-16 shrink-0 text-sm tabular-nums">
        {time}
        <span className="text-faint block text-xs">
          {formatDuration(t.durationMinutes, locale)}
        </span>
      </span>
      <button type="button" onClick={onOpen} className="min-h-11 min-w-0 flex-1 text-left">
        <span className="flex items-center gap-2">
          <PriorityDot priority={t.priority} />
          <span className={cn("truncate font-medium", done && "text-muted line-through")}>
            {t.title}
          </span>
        </span>
        <span className="text-faint text-xs">
          {t.key}
          {live && <span className="text-ink ml-2 font-semibold">{tr("today.now")}</span>}
        </span>
      </button>
      {t.status === "TODO" && (
        <Button
          size="sm"
          variant="ghost"
          aria-label={tr("today.startKey", { key: t.key })}
          onClick={() => onStatus("IN_PROGRESS")}
        >
          <Icon name="play" size={14} />
          <span className="hidden sm:inline">{tr("today.start")}</span>
        </Button>
      )}
      <button
        type="button"
        aria-label={
          done
            ? tr("today.markKeyNotDone", { key: t.key })
            : tr("today.markKeyDone", { key: t.key })
        }
        title={done ? tr("today.markNotDone") : tr("today.markDone")}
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

/** Each side panel's icon sits on its own colour (DB-224). */
const PANEL_ICON = {
  clock: "bg-sage text-ink",
  flag: "bg-urgent-soft text-urgent",
  calendar: "bg-accent text-accent-ink",
} as const;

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
    <section
      className="bg-surface shadow-card border-line rounded-3xl border p-5"
      aria-label={title}
    >
      <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-3">
        <h2 className="font-display flex items-center gap-2.5 text-lg font-bold whitespace-nowrap">
          <span className={cn("grid size-8 place-items-center rounded-xl", PANEL_ICON[icon])}>
            <Icon name={icon} size={16} />
          </span>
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
  const tr = useTranslations();
  if (count <= 0) return null;
  return <li className="text-muted px-2 py-1 text-xs">{tr("today.more", { count })}</li>;
}
