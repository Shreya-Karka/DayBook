"use client";

import { useTranslations } from "next-intl";
import { useFormats } from "@/features/settings/hooks/useFormats";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/cn";
import { useLongPress } from "@/lib/use-long-press";
import { formatDuration } from "@/lib/dates";
import { DueChip } from "@/features/tickets/components/DueChip";
import { RepeatChip } from "@/features/tickets/components/RepeatChip";
import { ChecklistBadge } from "@/features/checklists/components/TicketChecklist";
import { PriorityPill } from "@/features/tickets/components/PriorityPill";
import { PRIORITY_STYLE } from "@/features/tickets/ticket.format";
import type { TicketDto } from "@/features/tickets/ticket.types";
import { isMovedOften } from "@/features/warnings/warnings";
import type { TicketStatus } from "@/features/tickets/ticket.types";
import { neighbourStatus, plannedLabel } from "../board";

/**
 * One card on the board: title, urgency, due date and planned time. The
 * whole card is a button that opens the ticket; it can also be dragged, or
 * moved with the left and right arrows while focused. On a phone, where
 * dragging isn't available, the arrow buttons move it one column, and
 * touching and holding the card opens a list of columns to move it to.
 */
export function BoardCard({
  ticket,
  timeZone,
  selected,
  dragging,
  buttonRef,
  onOpen,
  onKeyDown,
  onMove,
  onLongPress,
  onDragStart,
  onDragEnd,
}: {
  ticket: TicketDto;
  timeZone: string | null;
  selected: boolean;
  dragging: boolean;
  buttonRef: (el: HTMLButtonElement | null) => void;
  onOpen: () => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
  onMove: (status: TicketStatus) => void;
  /** Touch and hold on a phone: ask where to move it. */
  onLongPress: () => void;
  onDragStart: (e: React.DragEvent) => void;
  onDragEnd: () => void;
}) {
  const tr = useTranslations();
  const { locale } = useFormats();
  const t = ticket;
  const done = t.status === "DONE";
  const left = neighbourStatus(t.status, -1);
  const right = neighbourStatus(t.status, 1);
  const longPress = useLongPress(onLongPress);
  // After a touch and hold, the finger lifting must not also open or move the card.
  const tapped = (action: () => void) => () => {
    if (!longPress.takeClick()) action();
  };
  return (
    <li
      {...longPress.handlers}
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className={cn(
        "group bg-surface shadow-card relative cursor-grab overflow-hidden rounded-2xl border transition select-none [-webkit-touch-callout:none] hover:-translate-y-0.5 active:cursor-grabbing",
        selected ? "border-accent" : "border-line hover:border-faint",
        dragging && "opacity-40",
      )}
    >
      <span
        aria-hidden
        className={cn("absolute inset-y-0 left-0 w-1.5", PRIORITY_STYLE[t.priority].stripe)}
      />
      <button
        ref={buttonRef}
        type="button"
        onClick={tapped(onOpen)}
        onKeyDown={onKeyDown}
        aria-describedby="board-help"
        className="flex w-full flex-col gap-2 rounded-2xl pt-3 pr-3 pb-14 pl-4.5 text-left sm:pb-9"
      >
        <span className="flex items-start justify-between gap-2">
          <span className={cn("min-w-0 font-medium", done && "text-muted line-through")}>
            {t.title}
          </span>
          <span className="text-faint shrink-0 font-mono text-xs">{t.key}</span>
        </span>
        <span className="flex flex-wrap items-center gap-1.5">
          <PriorityPill priority={t.priority} />
          <DueChip ticket={t} />
          <RepeatChip ticket={t} />
          <ChecklistBadge ticket={t} className="h-6" />
          {t.scheduledStart && timeZone && (
            <span className="bg-surface-2 text-muted inline-flex h-6 items-center gap-1 rounded-full px-2 text-xs font-medium whitespace-nowrap">
              <Icon name="clock" size={12} />
              {plannedLabel(t.scheduledStart, timeZone, tr, undefined, locale)}
              <span className="text-faint">· {formatDuration(t.durationMinutes, locale)}</span>
            </span>
          )}
          {isMovedOften(t) && (
            <span className="bg-urgent-soft text-urgent inline-flex h-6 items-center rounded-full px-2 text-xs font-medium">
              {tr("tickets.movedOften")}
            </span>
          )}
        </span>
      </button>
      <span className="absolute right-1.5 bottom-1.5 flex gap-1">
        {left && (
          <MoveButton
            dir="left"
            label={tr("tickets.moveKeyTo", { key: t.key, status: tr(`tickets.status.${left}`) })}
            onClick={tapped(() => onMove(left))}
          />
        )}
        {right && (
          <MoveButton
            dir="right"
            label={tr("tickets.moveKeyTo", { key: t.key, status: tr(`tickets.status.${right}`) })}
            onClick={tapped(() => onMove(right))}
          />
        )}
      </span>
    </li>
  );
}

function MoveButton({
  dir,
  label,
  onClick,
}: {
  dir: "left" | "right";
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      tabIndex={-1}
      onClick={onClick}
      className="text-faint hover:bg-surface-2 hover:text-ink grid size-11 place-items-center rounded-lg sm:size-7"
    >
      <Icon name="move" size={14} className={dir === "left" ? "rotate-180" : undefined} />
    </button>
  );
}
