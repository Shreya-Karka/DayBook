"use client";

import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/cn";
import { estimateLabel, movedLabel, STATUS_DOT } from "../ticket.format";
import type { TicketDto, TicketStatus } from "../ticket.types";
import { isMovedOften, isPlannedTimePassed, needsTime } from "@/features/warnings/warnings";
import { movedTimes } from "@/features/warnings/warnings.format";
import { DueChip } from "./DueChip";
import { RepeatChip } from "./RepeatChip";
import { ChecklistBadge } from "@/features/checklists/components/TicketChecklist";
import { PriorityDot } from "./PriorityPill";
import { useTranslations } from "next-intl";
import { useFormats } from "@/features/settings/hooks/useFormats";

const WARNING_CHIP =
  "bg-urgent-soft text-urgent h-6 shrink-0 items-center rounded-full px-2 text-xs font-medium whitespace-nowrap";

const NEXT_STATUS: Record<TicketStatus, TicketStatus> = {
  TODO: "IN_PROGRESS",
  IN_PROGRESS: "DONE",
  DONE: "TODO",
};

/**
 * One ticket in the list. The round button on the left moves it one step
 * (To do → Doing → Done); the rest of the row opens the ticket.
 */
export function TicketRow({
  ticket,
  selected,
  onOpen,
  onStatus,
}: {
  ticket: TicketDto;
  selected: boolean;
  onOpen: () => void;
  onStatus: (status: TicketStatus) => void;
}) {
  const next = NEXT_STATUS[ticket.status];
  const done = ticket.status === "DONE";
  const now = new Date();
  const t = useTranslations();
  const { locale } = useFormats();
  const nextName = t(`tickets.status.${next}`);
  return (
    <li
      className={cn(
        "group bg-surface flex items-center gap-3 rounded-xl border px-3 py-0.5 transition sm:py-2.5",
        selected ? "border-accent shadow-sm" : "border-line hover:border-faint",
      )}
    >
      <button
        type="button"
        onClick={() => onStatus(next)}
        aria-label={t("tickets.moveKeyTo", { key: ticket.key, status: nextName })}
        title={t("tickets.moveTo", { status: nextName })}
        className="group/dot -ml-3 grid size-11 shrink-0 place-items-center rounded-full sm:ml-0 sm:size-5"
      >
        {/* The dot stays small; on a phone the button around it is 44px so it is easy to tap. */}
        <span
          className={cn(
            "grid size-5 place-items-center rounded-full transition group-hover/dot:scale-110",
            STATUS_DOT[ticket.status],
          )}
        >
          {done && <Icon name="check" size={12} className="text-white" />}
        </span>
      </button>
      <button
        type="button"
        onClick={onOpen}
        className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left sm:min-h-0"
      >
        <PriorityDot priority={ticket.priority} />
        <span className="text-faint w-16 shrink-0 font-mono text-xs">{ticket.key}</span>
        <span
          className={cn("min-w-0 flex-1 truncate font-medium", done && "text-muted line-through")}
        >
          {ticket.title}
        </span>
        <ChecklistBadge ticket={ticket} className="hidden sm:inline-flex" />
        {ticket.followUpCount > 0 && (
          <span
            className="text-faint hidden items-center gap-1 text-xs sm:inline-flex"
            aria-label={t("tickets.followUpsDone", {
              done: ticket.followUpDoneCount,
              count: ticket.followUpCount,
            })}
          >
            <Icon name="branch" size={13} />
            {ticket.followUpDoneCount}/{ticket.followUpCount}
          </span>
        )}
        {ticket.noteCount > 0 && (
          <span
            className="text-faint hidden items-center gap-1 text-xs sm:inline-flex"
            aria-label={t("tickets.noteCount", { count: ticket.noteCount })}
          >
            <Icon name="note" size={13} />
            {ticket.noteCount}
          </span>
        )}
        {isMovedOften(ticket) ? (
          <span
            title={movedTimes(ticket.rescheduleCount, t)}
            className={cn(WARNING_CHIP, "hidden sm:inline-flex")}
          >
            {t("tickets.movedOften")}
          </span>
        ) : (
          movedLabel(ticket, t) && (
            <span className="text-faint hidden text-xs whitespace-nowrap sm:inline">
              {movedLabel(ticket, t)}
            </span>
          )
        )}
        {isPlannedTimePassed(ticket, now) && (
          <span className={cn(WARNING_CHIP, "hidden sm:inline-flex")}>
            {t("tickets.plannedPassed")}
          </span>
        )}
        {needsTime(ticket) && (
          <span className={cn(WARNING_CHIP, "inline-flex")}>{t("tickets.needsTime")}</span>
        )}
        <span className="hidden gap-1 sm:inline-flex">
          <RepeatChip ticket={ticket} />
          <DueChip ticket={ticket} />
        </span>
        <span className="text-muted hidden w-14 shrink-0 text-right text-xs md:inline">
          {estimateLabel(ticket.durationMinutes, locale)}
        </span>
      </button>
    </li>
  );
}
