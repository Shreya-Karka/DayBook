"use client";

import { useTranslations } from "next-intl";
import { useFormats } from "@/features/settings/hooks/useFormats";
import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Segmented } from "@/components/ui/Segmented";
import { fetcher } from "@/lib/http-client";
import { addDayKey, dayInZone, zonedTime } from "@/lib/zoned-time";
import { CALENDAR_REFRESH_MS, type BusyResponseDto } from "@/features/calendar/calendar.types";
import { formatTimeRange } from "@/features/scheduling/scheduling.format";
import { settingsKey, type UserSettingsDto } from "@/features/settings/settings.types";
import { TicketPanelHost } from "@/features/tickets/components/TicketPanelHost";
import { useWorkspaceTickets } from "@/features/tickets/hooks/useWorkspaceTickets";
import { useOpenTicket } from "@/features/tickets/hooks/useOpenTicket";
import { compareByUrgency } from "@/features/tickets/ticket.rules";
import type { TicketDto } from "@/features/tickets/ticket.types";
import {
  dropInstant,
  rangeLabel,
  stepFocus,
  visibleDays,
  type CalendarMode,
  type Point,
} from "../calendar-view";
import { CalendarGrid, slotAtPoint, type DragInfo, type TicketChange } from "./CalendarGrid";
import { useFinePointer, useTouchDrag } from "./useTouchDrag";
import { PlanList } from "./PlanList";
import { CALENDAR_WEEK_EVENT } from "@/features/shortcuts/shortcut-events";

const MODE_STORAGE = "daybook.calendar.mode";
/** Narrower than Tailwind's sm breakpoint (640px). */
const PHONE_QUERY = "(max-width: 639.98px)";

/** GET /api/calendar/busy for the days on screen. */
export const busyKey = (days: string[], timeZone: string) => {
  const from = zonedTime(days[0]!, 0, timeZone).toISOString();
  const to = zonedTime(addDayKey(days[days.length - 1]!, 1), 0, timeZone).toISOString();
  return `/api/calendar/busy?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
};

/** Statuses that get a note under the calendar. */
const NOTED = ["not_connected", "reconnect_needed", "unavailable"] as const;
type NotedStatus = (typeof NOTED)[number];
const isNoted = (s: BusyResponseDto["status"]): s is NotedStatus =>
  (NOTED as readonly string[]).includes(s);

/**
 * The Calendar screen (DB-35): the week or one day as a time grid, with the
 * tickets that still need a time beside it. Drag a ticket onto a time to
 * plan it, drag a planned ticket to move it, or drag its bottom edge to
 * change its length. Every change saves at once with Undo; moving to a
 * later day counts as "moved" on the server, as everywhere else.
 */
export function CalendarScreen({ workspaceId }: { workspaceId: string }) {
  const tr = useTranslations();
  const { locale, weekStart } = useFormats();
  const data = useWorkspaceTickets(workspaceId);
  const { tickets, error, isLoading, update } = data;
  const { data: settings } = useSWR<UserSettingsDto>(settingsKey, fetcher);
  const [mode, setMode] = useState<CalendarMode>("week");
  const [focus, setFocus] = useState<string | null>(null);
  const [openId, setOpenId] = useOpenTicket(data);
  const [drag, setDrag] = useState<DragInfo | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const mouseDrag = useFinePointer();
  const [touchAt, setTouchAt] = useState<Point | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem(MODE_STORAGE);
    if (saved === "week" || saved === "day") setMode(saved);
    // A week is too wide for a phone, so phones start on one day (DB-37).
    else if (window.matchMedia(PHONE_QUERY).matches) setMode("day");
    // The W shortcut (DB-38) asks for the week, also when the Calendar is already showing.
    const toWeek = () => setMode("week");
    window.addEventListener(CALENDAR_WEEK_EVENT, toWeek);
    return () => window.removeEventListener(CALENDAR_WEEK_EVENT, toWeek);
  }, []);
  const changeMode = (next: CalendarMode) => {
    setMode(next);
    try {
      localStorage.setItem(MODE_STORAGE, next);
    } catch {
      // Private mode: the choice lasts until the page closes.
    }
  };

  const timeZone = settings?.timeZone ?? null;
  const today = timeZone ? dayInZone(new Date(), timeZone) : null;
  const day = focus ?? today;
  const days = useMemo(
    () => (day ? visibleDays(day, mode, weekStart) : []),
    [day, mode, weekStart],
  );

  const { data: busy } = useSWR<BusyResponseDto>(
    timeZone && days.length ? busyKey(days, timeZone) : null,
    fetcher,
    { refreshInterval: CALENDAR_REFRESH_MS },
  );

  const toPlan = useMemo(
    () =>
      tickets
        .filter((t) => t.status !== "DONE" && !t.scheduledStart)
        .sort((a, b) => compareByUrgency(a, b)),
    [tickets],
  );
  const placed = useMemo(() => tickets.filter((t) => t.scheduledStart), [tickets]);

  function change(t: TicketDto, patch: TicketChange, how: "drag" | "keys" | "resize") {
    if (timeZone && patch.scheduledStart) {
      const end = new Date(
        new Date(patch.scheduledStart).getTime() + t.durationMinutes * 60_000,
      ).toISOString();
      const when = formatTimeRange({ start: patch.scheduledStart, end }, timeZone, tr, locale);
      const dayWord = new Intl.DateTimeFormat(locale, {
        timeZone,
        weekday: "short",
        month: "short",
        day: "numeric",
      }).format(new Date(patch.scheduledStart));
      setAnnouncement(tr("calendar.plannedFor", { key: t.key, day: dayWord, time: when }));
    } else if (patch.durationMinutes) {
      setAnnouncement(tr("calendar.nowLong", { key: t.key, count: patch.durationMinutes }));
    }
    // Keyboard nudges come in quick steps; one Undo per step would flood the screen.
    void update(t, patch, how !== "keys");
  }

  // On a phone: press and hold a ticket, then slide it to a time (DB-218).
  const startTouchDrag = useTouchDrag<DragInfo>({
    onStart: (info, at) => {
      setDrag(info);
      setTouchAt(at);
    },
    onMove: setTouchAt,
    onEnd: (at) => {
      if (at && drag && timeZone) {
        const slot = slotAtPoint(at, drag.grabOffsetPx, drag.ticket.durationMinutes);
        if (slot) {
          const start = dropInstant(slot.day, slot.minute, timeZone).toISOString();
          const before = drag.ticket.scheduledStart;
          if (start !== (before && new Date(before).toISOString())) {
            change(drag.ticket, { scheduledStart: start }, "drag");
          }
        }
      }
      setDrag(null);
      setTouchAt(null);
    },
  });

  function startDrag(e: React.DragEvent, info: DragInfo) {
    e.dataTransfer.setData("text/plain", info.ticket.id);
    e.dataTransfer.effectAllowed = "move";
    setDrag(info);
  }

  return (
    <section className="flex flex-col gap-5" aria-labelledby="calendar-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 id="calendar-title" className="font-display text-2xl font-bold tracking-tight">
            {tr("calendar.title")}
          </h1>
          {days.length > 0 && <p className="text-muted text-sm">{rangeLabel(days, locale)}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              variant="ghost"
              aria-label={
                mode === "week" ? tr("calendar.previousWeek") : tr("calendar.previousDay")
              }
              disabled={!day}
              onClick={() => day && setFocus(stepFocus(day, mode, -1))}
            >
              <Icon name="move" size={16} className="rotate-180" />
            </Button>
            <Button size="sm" variant="secondary" disabled={!today} onClick={() => setFocus(today)}>
              {tr("dates.today")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-label={mode === "week" ? tr("calendar.nextWeek") : tr("calendar.nextDay")}
              disabled={!day}
              onClick={() => day && setFocus(stepFocus(day, mode, 1))}
            >
              <Icon name="move" size={16} />
            </Button>
          </div>
          <div className="w-40">
            <Segmented
              label={tr("calendar.view")}
              value={mode}
              onChange={changeMode}
              options={[
                { value: "week", label: tr("calendar.week") },
                { value: "day", label: tr("calendar.day") },
              ]}
            />
          </div>
        </div>
      </div>

      <p id="calendar-help" className="sr-only">
        {tr("calendar.help")}
      </p>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {error ? (
        <div role="alert" className="bg-urgent-soft text-urgent rounded-2xl px-5 py-4 text-sm">
          {tr("calendar.failed")}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
          <PlanList
            tickets={toPlan}
            loading={isLoading}
            onOpen={setOpenId}
            onDragStart={(e, t) => startDrag(e, { ticket: t, grabOffsetPx: 0 })}
            onDragEnd={() => setDrag(null)}
            onTouchDragStart={(e, t) => startTouchDrag(e, { ticket: t, grabOffsetPx: 0 })}
            mouseDrag={mouseDrag}
            draggingId={drag?.ticket.id ?? null}
          />
          <div className="flex min-w-0 flex-col gap-2">
            {!settings || !timeZone ? (
              <div className="bg-surface-2 h-[60vh] animate-pulse rounded-2xl" />
            ) : (
              <CalendarGrid
                days={days}
                timeZone={timeZone}
                hours={settings}
                tickets={placed}
                meetings={busy?.busy ?? []}
                openId={openId}
                drag={drag}
                onDragStart={startDrag}
                onDragEnd={() => setDrag(null)}
                touchAt={touchAt}
                onTouchDragStart={startTouchDrag}
                mouseDrag={mouseDrag}
                onOpen={setOpenId}
                onChange={change}
                onPickDay={(d) => {
                  setFocus(d);
                  changeMode("day");
                }}
              />
            )}
            {busy && isNoted(busy.status) && (
              <p className="text-faint text-xs">{tr(`calendar.note.${busy.status}`)}</p>
            )}
          </div>
        </div>
      )}

      {/* The ticket follows the finger during a touch drag, just above it. */}
      {drag && touchAt && (
        <div
          aria-hidden
          className="bg-brand text-brand-ink shadow-card pointer-events-none fixed z-50 max-w-56 -translate-x-1/2 -translate-y-[150%] truncate rounded-lg px-3 py-1.5 text-xs font-semibold"
          style={{ left: touchAt.x, top: touchAt.y }}
        >
          {drag.ticket.title}
        </div>
      )}

      <TicketPanelHost data={data} openId={openId} onOpen={setOpenId} />
    </section>
  );
}
