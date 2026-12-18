"use client";

import { useTranslations } from "next-intl";
import { useFormats } from "@/features/settings/hooks/useFormats";
import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { MINUTE } from "@/lib/dates";

import type { BusyBlockDto } from "@/features/calendar/calendar.types";
import { formatTimeRange } from "@/features/scheduling/scheduling.format";
import type { UserSettingsDto } from "@/features/settings/settings.types";
import { ChecklistBadge } from "@/features/checklists/components/TicketChecklist";
import type { TicketDto, TicketPriority } from "@/features/tickets/ticket.types";
import {
  DAY_MINUTES,
  daySegments,
  dropInstant,
  dropMinute,
  edgeScrollStep,
  hourLabel,
  keyChange,
  layoutLanes,
  nowLine,
  resizedDuration,
  workBands,
  type DaySegment,
  type Point,
} from "../calendar-view";

/** Height of one hour on screen. */
export const HOUR_PX = 48;
/**
 * Shortest a planned block is drawn: its button is then at least 24px tall,
 * the smallest tap target WCAG 2.5.8 allows (DB-262). A 15-minute ticket
 * would otherwise be a 10px sliver that a finger can't hit.
 */
export const MIN_BLOCK_PX = 28;

export interface DragInfo {
  ticket: TicketDto;
  /** How far below the block's top it was grabbed, so a drop keeps that point under the pointer. */
  grabOffsetPx: number;
}

export type TicketChange = { scheduledStart?: string; durationMinutes?: number };

/**
 * The day and minute under a point on the screen, for a touch drag
 * (DB-218), or null when the point isn't over a day column.
 */
export function slotAtPoint(
  at: Point,
  grabOffsetPx: number,
  durationMinutes: number,
): { day: string; minute: number } | null {
  const column = document
    .elementFromPoint(at.x, at.y)
    ?.closest<HTMLElement>("[data-day][role='region']");
  const day = column?.dataset.day;
  if (!column || !day) return null;
  const y = at.y - column.getBoundingClientRect().top;
  return { day, minute: dropMinute(y, HOUR_PX, grabOffsetPx, durationMinutes) };
}

/**
 * Planned time reads as green, and urgent work stands out in coral (DB-224).
 * The edge shows the urgency; the text stays ink, which is readable on both.
 */
const EDGE: Record<TicketPriority, string> = {
  URGENT: "border-coral",
  HIGH: "border-high",
  MEDIUM: "border-medium",
  LOW: "border-sage",
};

interface Block {
  id: string;
  seg: DaySegment;
  ticket?: TicketDto;
  meeting?: BusyBlockDto;
}

/**
 * The time grid of the calendar (DB-35): one column per day, working hours
 * shaded light, meetings hatched, planned tickets as blocks. A ticket can be
 * dropped on a time, its bottom edge dragged to change its length, or moved
 * with the arrow keys while focused.
 */
export function CalendarGrid({
  days,
  timeZone,
  hours,
  tickets,
  meetings,
  openId,
  drag,
  onDragStart,
  onDragEnd,
  touchAt,
  onTouchDragStart,
  mouseDrag,
  onOpen,
  onChange,
  onPickDay,
}: {
  days: string[];
  timeZone: string;
  hours: UserSettingsDto;
  tickets: TicketDto[];
  meetings: BusyBlockDto[];
  openId: string | null;
  drag: DragInfo | null;
  onDragStart: (e: React.DragEvent, info: DragInfo) => void;
  onDragEnd: () => void;
  /** Where the finger is during a touch drag (DB-218). */
  touchAt: Point | null;
  onTouchDragStart: (e: React.TouchEvent, info: DragInfo) => void;
  /** False on a touch screen, where the browser's own drag is off. */
  mouseDrag: boolean;
  onOpen: (id: string) => void;
  onChange: (t: TicketDto, change: TicketChange, how: "drag" | "keys" | "resize") => void;
  onPickDay: (day: string) => void;
}) {
  const tr = useTranslations();
  const { locale } = useFormats();
  const [hover, setHover] = useState<{ day: string; minute: number } | null>(null);
  const [resize, setResize] = useState<{ id: string; duration: number } | null>(null);
  const resizing = useRef<{ ticket: TicketDto; startMin: number; column: HTMLElement } | null>(
    null,
  );
  const scroller = useRef<HTMLDivElement>(null);
  const focusAfter = useRef<string | null>(null);
  const [now, setNow] = useState(() => new Date());

  // Move the "now" line along once a minute.
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  // Open the grid at the start of the working day, not at midnight.
  useEffect(() => {
    if (scroller.current) {
      scroller.current.scrollTop = Math.max(0, (hours.workdayStartMin / 60 - 1) * HOUR_PX);
    }
  }, [hours.workdayStartMin]);

  const byDay = useMemo(() => {
    const map = new Map<string, Block[]>(days.map((d) => [d, []]));
    for (const t of tickets) {
      if (!t.scheduledStart) continue;
      const start = new Date(t.scheduledStart);
      const length = resize?.id === t.id ? resize.duration : t.durationMinutes;
      const end = new Date(start.getTime() + length * MINUTE);
      for (const seg of daySegments(start, end, days, timeZone)) {
        map.get(seg.day)?.push({ id: `${t.id}@${seg.day}`, seg, ticket: t });
      }
    }
    meetings.forEach((m, i) => {
      for (const seg of daySegments(new Date(m.start), new Date(m.end), days, timeZone)) {
        map.get(seg.day)?.push({ id: `meeting-${i}@${seg.day}`, seg, meeting: m });
      }
    });
    return map;
  }, [days, timeZone, tickets, meetings, resize]);

  // After a keyboard move, keep focus on the ticket wherever it now sits.
  useEffect(() => {
    const id = focusAfter.current;
    if (!id) return;
    focusAfter.current = null;
    document.querySelector<HTMLElement>(`[data-ticket-block="${id}"]`)?.focus();
  }, [byDay]);

  const line = nowLine(days, now, timeZone);
  const dropLength = drag?.ticket.durationMinutes ?? 60;

  function minuteAt(e: React.DragEvent, column: HTMLElement): number {
    const y = e.clientY - column.getBoundingClientRect().top;
    return dropMinute(y, HOUR_PX, drag?.grabOffsetPx ?? 0, dropLength);
  }

  // Touch drag (DB-218): show where the ticket would land under the finger,
  // and scroll the grid, or the page, while the finger rests near an edge.
  useEffect(() => {
    if (!drag || !touchAt) return;
    const showSlot = () => {
      const slot = slotAtPoint(touchAt, drag.grabOffsetPx, dropLength);
      setHover((prev) =>
        slot && prev?.day === slot.day && prev.minute === slot.minute ? prev : slot,
      );
    };
    showSlot();
    const box = scroller.current?.getBoundingClientRect();
    const inGrid =
      box &&
      touchAt.x >= box.left &&
      touchAt.x <= box.right &&
      touchAt.y >= box.top &&
      touchAt.y <= box.bottom;
    const gridStep = inGrid
      ? edgeScrollStep(touchAt.y, Math.max(box.top, 0), Math.min(box.bottom, window.innerHeight))
      : 0;
    const pageStep = edgeScrollStep(touchAt.y, 0, window.innerHeight);
    if (!gridStep && !pageStep) return;
    let frame = requestAnimationFrame(function tick() {
      const grid = scroller.current;
      const gridCanMove =
        grid &&
        gridStep !== 0 &&
        (gridStep < 0
          ? grid.scrollTop > 0
          : grid.scrollTop + grid.clientHeight < grid.scrollHeight);
      if (gridCanMove) grid.scrollBy(0, gridStep);
      else if (pageStep) window.scrollBy(0, pageStep);
      showSlot();
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [drag, touchAt, dropLength]);

  // A finished or cancelled touch drag leaves no outline behind.
  useEffect(() => {
    if (!drag) setHover(null);
  }, [drag]);

  function onDrop(e: React.DragEvent<HTMLElement>, day: string) {
    e.preventDefault();
    setHover(null);
    if (!drag) return;
    const start = dropInstant(day, minuteAt(e, e.currentTarget), timeZone).toISOString();
    if (
      start !== (drag.ticket.scheduledStart && new Date(drag.ticket.scheduledStart).toISOString())
    ) {
      onChange(drag.ticket, { scheduledStart: start }, "drag");
    }
    onDragEnd();
  }

  function startResize(e: React.PointerEvent<HTMLElement>, t: TicketDto, seg: DaySegment) {
    e.preventDefault();
    e.stopPropagation();
    const column = e.currentTarget.closest<HTMLElement>("[data-day]");
    if (!column) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    resizing.current = { ticket: t, startMin: seg.startMin, column };
    setResize({ id: t.id, duration: t.durationMinutes });
  }

  function moveResize(e: React.PointerEvent) {
    const r = resizing.current;
    if (!r) return;
    const y = e.clientY - r.column.getBoundingClientRect().top;
    const duration = resizedDuration(r.startMin, y, HOUR_PX);
    setResize((prev) => (prev?.duration === duration ? prev : { id: r.ticket.id, duration }));
  }

  function endResize() {
    const r = resizing.current;
    resizing.current = null;
    if (r && resize && resize.duration !== r.ticket.durationMinutes) {
      onChange(r.ticket, { durationMinutes: resize.duration }, "resize");
    }
    setResize(null);
  }

  const columns = `56px repeat(${days.length}, minmax(0, 1fr))`;

  return (
    <div
      ref={scroller}
      className="border-line bg-surface relative max-h-[72vh] overflow-auto rounded-2xl border"
    >
      <div className={cn(days.length > 1 && "min-w-[720px]")}>
        {/* Day names, kept in view while scrolling. */}
        <div
          className="bg-surface border-line sticky top-0 z-20 grid border-b"
          style={{ gridTemplateColumns: columns }}
        >
          <span />
          {days.map((day) => {
            const isToday = line?.day === day;
            return (
              <button
                key={day}
                type="button"
                onClick={() => onPickDay(day)}
                title={tr("calendar.showDay")}
                className="hover:bg-surface-2 flex flex-col items-center py-2 text-xs"
              >
                <span className="text-muted">{weekdayShort(day, locale)}</span>
                <span
                  className={cn(
                    "mt-0.5 grid size-7 place-items-center rounded-full text-sm font-semibold",
                    isToday && "bg-brand text-brand-ink",
                  )}
                >
                  {Number(day.slice(8))}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid" style={{ gridTemplateColumns: columns }}>
          {/* Hour labels. */}
          <div className="relative" style={{ height: 24 * HOUR_PX }} aria-hidden>
            {Array.from({ length: 23 }, (_, i) => i + 1).map((h) => (
              <span
                key={h}
                className="text-faint absolute right-2 -translate-y-1/2 text-[11px]"
                style={{ top: h * HOUR_PX }}
              >
                {hourLabel(h, locale)}
              </span>
            ))}
          </div>

          {days.map((day) => {
            const blocks = byDay.get(day) ?? [];
            const lanes = layoutLanes(
              blocks.map((b) => ({ id: b.id, startMin: b.seg.startMin, endMin: b.seg.endMin })),
            );
            return (
              <div
                key={day}
                data-day={day}
                role="region"
                aria-label={longDay(day, locale)}
                className={cn(
                  "bg-surface-2/70 border-line relative border-l",
                  hover?.day === day && "bg-accent/10",
                )}
                style={{ height: 24 * HOUR_PX }}
                onDragOver={(e) => {
                  if (!drag) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  const minute = minuteAt(e, e.currentTarget);
                  if (hover?.day !== day || hover.minute !== minute) setHover({ day, minute });
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHover(null);
                }}
                onDrop={(e) => onDrop(e, day)}
              >
                {/* Working hours are the light part of the day. */}
                {workBands(day, hours).map((b) => (
                  <div
                    key={b.startMin}
                    aria-hidden
                    className="bg-surface absolute inset-x-0"
                    style={{ top: px(b.startMin), height: px(b.endMin - b.startMin) }}
                  />
                ))}
                {Array.from({ length: 23 }, (_, i) => i + 1).map((h) => (
                  <div
                    key={h}
                    aria-hidden
                    className="border-line/70 absolute inset-x-0 border-t"
                    style={{ top: h * HOUR_PX }}
                  />
                ))}

                {blocks.map((b) => {
                  const laid = lanes.get(b.id) ?? { lane: 0, lanes: 1 };
                  const style = {
                    top: px(b.seg.startMin),
                    height: Math.max(px(b.seg.endMin - b.seg.startMin), MIN_BLOCK_PX),
                    left: `${(laid.lane / laid.lanes) * 100}%`,
                    width: `${100 / laid.lanes}%`,
                  };
                  if (b.meeting) {
                    return (
                      <div
                        key={b.id}
                        className="absolute p-0.5"
                        style={style}
                        title={tr("calendar.busyAt", {
                          time: formatTimeRange(b.meeting, timeZone, tr, locale),
                        })}
                      >
                        <div className="busy-hatch text-muted h-full overflow-hidden rounded-lg px-2 py-1 text-[11px]">
                          {tr("calendar.busy")}
                        </div>
                      </div>
                    );
                  }
                  const t = b.ticket!;
                  const range = formatTimeRange(
                    {
                      start: t.scheduledStart!,
                      end: new Date(
                        new Date(t.scheduledStart!).getTime() +
                          (resize?.id === t.id ? resize.duration : t.durationMinutes) * MINUTE,
                      ).toISOString(),
                    },
                    timeZone,
                    tr,
                    locale,
                  );
                  const tall = b.seg.endMin - b.seg.startMin >= 45;
                  return (
                    <div
                      key={b.id}
                      draggable={mouseDrag && !resize}
                      onTouchStart={(e) => {
                        if (resizing.current) return;
                        if ((e.target as HTMLElement).closest("[data-resize]")) return;
                        const touch = e.touches[0];
                        const grab = touch
                          ? touch.clientY - e.currentTarget.getBoundingClientRect().top
                          : 0;
                        onTouchDragStart(e, {
                          ticket: t,
                          grabOffsetPx: b.seg.fromBefore ? 0 : grab,
                        });
                      }}
                      onDragStart={(e) => {
                        if (resizing.current) return e.preventDefault();
                        const grab = e.clientY - e.currentTarget.getBoundingClientRect().top;
                        onDragStart(e, { ticket: t, grabOffsetPx: b.seg.fromBefore ? 0 : grab });
                      }}
                      onDragEnd={onDragEnd}
                      className={cn(
                        "absolute z-10 p-0.5 select-none [-webkit-touch-callout:none]",
                        drag?.ticket.id === t.id && "opacity-40",
                      )}
                      style={style}
                    >
                      <button
                        type="button"
                        data-ticket-block={t.id}
                        onClick={() => onOpen(t.id)}
                        onKeyDown={(e) => {
                          const change = keyChange(
                            {
                              scheduledStart: t.scheduledStart!,
                              durationMinutes: t.durationMinutes,
                            },
                            e.key,
                            e.shiftKey,
                            timeZone,
                          );
                          if (!change) return;
                          e.preventDefault();
                          focusAfter.current = t.id;
                          onChange(t, change, "keys");
                        }}
                        aria-describedby="calendar-help"
                        className={cn(
                          "shadow-card flex h-full w-full cursor-grab flex-col overflow-hidden border-l-4 px-2 py-1 text-left text-xs active:cursor-grabbing",
                          // Done work is greyed with a line through, not faded, so
                          // its text still meets contrast (DB-159).
                          EDGE[t.priority],
                          t.status === "DONE"
                            ? "bg-surface-2 text-muted line-through"
                            : t.priority === "URGENT"
                              ? "bg-urgent-soft text-ink"
                              : "bg-success-soft text-ink",
                          b.seg.fromBefore ? "rounded-t-none" : "rounded-t-lg",
                          b.seg.goesOn ? "rounded-b-none" : "rounded-b-lg",
                          openId === t.id && "ring-accent ring-2",
                        )}
                      >
                        {/* The name is the text itself, "KEY: title time", so the
                            visible words are always part of it (WCAG 2.5.3). */}
                        <span className="sr-only">{t.key}:</span>
                        <span className="text-ink truncate font-semibold">{t.title}</span>
                        <span className={tall ? "truncate" : "sr-only"}>{range}</span>
                        {tall && <ChecklistBadge ticket={t} className="text-current" />}
                      </button>
                      {!b.seg.goesOn && t.status !== "DONE" && (
                        <span
                          aria-hidden
                          data-resize
                          title={tr("calendar.resize")}
                          onPointerDown={(e) => startResize(e, t, b.seg)}
                          onPointerMove={moveResize}
                          onPointerUp={endResize}
                          onPointerCancel={endResize}
                          className="absolute inset-x-2 bottom-0 h-2 cursor-ns-resize touch-none"
                        />
                      )}
                    </div>
                  );
                })}

                {drag && hover?.day === day && (
                  <div
                    aria-hidden
                    className="border-accent bg-accent/15 text-ink pointer-events-none absolute inset-x-1 z-20 rounded-lg border-2 border-dashed px-2 py-1 text-[11px] font-medium"
                    style={{
                      top: px(hover.minute),
                      height: px(Math.min(dropLength, DAY_MINUTES - hover.minute)),
                    }}
                  >
                    {formatTimeRange(
                      {
                        start: dropInstant(day, hover.minute, timeZone).toISOString(),
                        end: new Date(
                          dropInstant(day, hover.minute, timeZone).getTime() + dropLength * MINUTE,
                        ).toISOString(),
                      },
                      timeZone,
                      tr,
                      locale,
                    )}
                  </div>
                )}

                {line?.day === day && (
                  <div
                    aria-hidden
                    className="bg-coral pointer-events-none absolute inset-x-0 z-30 h-0.5"
                    style={{ top: px(line.minute) }}
                  >
                    <span className="bg-coral absolute -top-1 -left-1 size-2.5 rounded-full" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const px = (minutes: number) => (minutes / 60) * HOUR_PX;

const at = (day: string) => new Date(`${day}T12:00:00Z`);
const weekdayShort = (day: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { timeZone: "UTC", weekday: "short" }).format(at(day));
const longDay = (day: string, locale: string) =>
  new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    weekday: "long",
    month: "short",
    day: "numeric",
  }).format(at(day));
