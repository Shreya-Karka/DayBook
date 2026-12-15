"use client";

import { useTranslations } from "next-intl";
import { useFormats } from "@/features/settings/hooks/useFormats";
import { cn } from "@/lib/cn";
import { formatDuration } from "@/lib/dates";
import { DueChip } from "@/features/tickets/components/DueChip";
import { PriorityDot } from "@/features/tickets/components/PriorityPill";
import type { TicketDto } from "@/features/tickets/ticket.types";

/**
 * "To plan": open tickets with no time yet, most urgent first. Drag one
 * onto the calendar to give it a time, or open it to pick a suggested time.
 */
export function PlanList({
  tickets,
  loading,
  onOpen,
  onDragStart,
  onDragEnd,
  onTouchDragStart,
  mouseDrag,
  draggingId,
}: {
  tickets: TicketDto[];
  loading: boolean;
  onOpen: (id: string) => void;
  onDragStart: (e: React.DragEvent, t: TicketDto) => void;
  onDragEnd: () => void;
  /** Press and hold on a phone (DB-218). */
  onTouchDragStart: (e: React.TouchEvent, t: TicketDto) => void;
  /** False on a touch screen, where the browser's own drag is off. */
  mouseDrag: boolean;
  draggingId: string | null;
}) {
  const tr = useTranslations();
  const { locale } = useFormats();
  return (
    <section
      aria-labelledby="plan-list-title"
      className="bg-surface border-line flex flex-col gap-3 rounded-2xl border p-4 lg:sticky lg:top-4 lg:self-start"
    >
      <div>
        <h2 id="plan-list-title" className="font-semibold">
          {tr("calendar.toPlan")}
        </h2>
        <p className="text-muted mt-0.5 text-xs">{tr("calendar.toPlanHint")}</p>
      </div>
      {loading ? (
        <div className="flex flex-col gap-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="bg-surface-2 h-14 animate-pulse rounded-xl" />
          ))}
        </div>
      ) : tickets.length === 0 ? (
        <p className="text-faint border-line rounded-xl border border-dashed px-3 py-6 text-center text-sm">
          {tr("calendar.allPlanned")}
        </p>
      ) : (
        <ul className="flex max-h-[60vh] flex-col gap-2 overflow-y-auto">
          {tickets.map((t) => (
            <li
              key={t.id}
              draggable={mouseDrag}
              onDragStart={(e) => onDragStart(e, t)}
              onDragEnd={onDragEnd}
              onTouchStart={(e) => onTouchDragStart(e, t)}
              className={cn(
                "cursor-grab select-none [-webkit-touch-callout:none] active:cursor-grabbing",
                draggingId === t.id && "opacity-40",
              )}
            >
              <button
                type="button"
                onClick={() => onOpen(t.id)}
                className={cn(
                  "border-line hover:border-faint bg-surface-2/40 flex w-full flex-col gap-1.5 rounded-xl border px-3 py-2 text-left transition",
                )}
              >
                <span className="flex items-start gap-2">
                  <PriorityDot priority={t.priority} className="mt-1.5" />
                  <span className="min-w-0 flex-1 text-sm font-medium">{t.title}</span>
                </span>
                <span className="flex flex-wrap items-center gap-1.5 pl-4.5">
                  <span className="text-faint font-mono text-xs">{t.key}</span>
                  <span className="text-muted text-xs">
                    {formatDuration(t.durationMinutes, locale)}
                  </span>
                  <DueChip ticket={t} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
