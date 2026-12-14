"use client";

import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/cn";
import { estimateLabel, movedLabel, STATUS_DOT } from "../ticket.format";
import { STATUS_LABEL, type TicketDto, type TicketStatus } from "../ticket.types";
import { DueChip } from "./DueChip";
import { PriorityDot } from "./PriorityPill";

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
  return (
    <li
      className={cn(
        "group bg-surface flex items-center gap-3 rounded-xl border px-3 py-2.5 transition",
        selected ? "border-accent shadow-sm" : "border-line hover:border-faint",
      )}
    >
      <button
        type="button"
        onClick={() => onStatus(next)}
        aria-label={`Move ${ticket.key} to ${STATUS_LABEL[next]}`}
        title={`Move to ${STATUS_LABEL[next]}`}
        className={cn(
          "grid size-5 shrink-0 place-items-center rounded-full transition hover:scale-110",
          STATUS_DOT[ticket.status],
        )}
      >
        {done && <Icon name="check" size={12} className="text-white" />}
      </button>
      <button
        type="button"
        onClick={onOpen}
        className="flex min-w-0 flex-1 items-center gap-3 text-left"
        aria-label={`Open ${ticket.key}: ${ticket.title}`}
      >
        <PriorityDot priority={ticket.priority} />
        <span className="text-faint w-16 shrink-0 font-mono text-xs">{ticket.key}</span>
        <span
          className={cn("min-w-0 flex-1 truncate font-medium", done && "text-muted line-through")}
        >
          {ticket.title}
        </span>
        {ticket.followUpCount > 0 && (
          <span
            className="text-faint hidden items-center gap-1 text-xs sm:inline-flex"
            aria-label={`${ticket.followUpDoneCount} of ${ticket.followUpCount} follow-ups done`}
          >
            <Icon name="branch" size={13} />
            {ticket.followUpDoneCount}/{ticket.followUpCount}
          </span>
        )}
        {ticket.noteCount > 0 && (
          <span
            className="text-faint hidden items-center gap-1 text-xs sm:inline-flex"
            aria-label={`${ticket.noteCount} notes`}
          >
            <Icon name="note" size={13} />
            {ticket.noteCount}
          </span>
        )}
        {movedLabel(ticket) && (
          <span className="text-high hidden text-xs font-medium whitespace-nowrap sm:inline">
            {movedLabel(ticket)}
          </span>
        )}
        <span className="hidden sm:inline-flex">
          <DueChip ticket={ticket} />
        </span>
        <span className="text-muted hidden w-14 shrink-0 text-right text-xs md:inline">
          {estimateLabel(ticket.durationMinutes)}
        </span>
      </button>
    </li>
  );
}
