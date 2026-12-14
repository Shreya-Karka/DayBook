"use client";

import { useEffect } from "react";
import useSWR from "swr";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { fetcher } from "@/lib/http-client";
import { dayInZone } from "@/lib/zoned-time";
import type { TicketDto } from "@/features/tickets/ticket.types";
import { formatSlot, loadWord } from "../scheduling.format";
import { suggestionsKey, type SuggestionsDto } from "../scheduling.types";

const NO_SLOT_TEXT = {
  too_long: "This is longer than any stretch of your workday. Try a shorter estimate, or split it.",
  no_free_time: "No free time in the next two weeks. Try a shorter estimate, or move something.",
} as const;

/**
 * "When to do it" in the ticket panel (DB-30): the planned time, if any,
 * and the three best free times, each with a one-click Plan. It reloads
 * whenever the ticket changes, so a new estimate gives new times at once.
 */
export function TicketSuggestions({
  ticket,
  onPlan,
}: {
  ticket: TicketDto;
  onPlan: (scheduledStart: string | null) => void;
}) {
  const { data, error, mutate } = useSWR<SuggestionsDto>(suggestionsKey(ticket.id), fetcher);

  useEffect(() => {
    void mutate();
  }, [ticket.updatedAt, mutate]);

  const now = new Date();
  const timeZone = data?.timeZone;
  const planned =
    ticket.scheduledStart && timeZone
      ? formatSlot(
          {
            start: ticket.scheduledStart,
            end: new Date(
              new Date(ticket.scheduledStart).getTime() + ticket.durationMinutes * 60_000,
            ).toISOString(),
            day: dayInZone(new Date(ticket.scheduledStart), timeZone),
          },
          timeZone,
          now,
        )
      : null;

  return (
    <div className="flex flex-col gap-3">
      {planned && (
        <div className="bg-medium-soft text-ink flex items-center gap-2 rounded-xl px-3 py-2 text-sm">
          <Icon name="calendar" size={16} />
          <span className="flex-1">Planned: {planned}</span>
          <Button variant="ghost" size="sm" onClick={() => onPlan(null)}>
            Clear
          </Button>
        </div>
      )}

      {error ? (
        <p className="text-muted text-sm">Free times didn&apos;t load.</p>
      ) : !data ? (
        <div
          className="bg-surface-2 h-24 animate-pulse rounded-xl"
          aria-label="Finding free times"
        />
      ) : data.slots.length === 0 ? (
        <p className="text-muted text-sm">{data.reason ? NO_SLOT_TEXT[data.reason] : null}</p>
      ) : (
        <>
          <p className="text-faint text-xs">
            {planned ? "Or move it to one of these free times:" : "Best free times for this:"}
          </p>
          <ul className="flex flex-col gap-2" aria-label="Suggested times">
            {data.slots.map((s) => (
              <li
                key={s.start}
                className="border-line flex items-center gap-3 rounded-xl border px-3 py-2"
              >
                <div className="flex-1">
                  <p className="text-sm font-medium">{formatSlot(s, data.timeZone, now)}</p>
                  <p className={s.afterDue ? "text-urgent text-xs" : "text-faint text-xs"}>
                    {s.afterDue ? "After the due date" : loadWord(s.dayLoad)}
                  </p>
                </div>
                <Button variant="primary" size="sm" onClick={() => onPlan(s.start)}>
                  Plan
                </Button>
              </li>
            ))}
          </ul>
          {data.slots.some((s) => s.afterDue) && (
            <p className="text-muted text-xs">
              Nothing fits before the due date, so these are the earliest times after it.
            </p>
          )}
          {data.calendar !== "connected" && (
            <p className="text-faint text-xs">
              {data.calendar === "not_connected"
                ? "Meetings aren't included until you connect your calendar."
                : "Your calendar didn't answer, so meetings aren't included right now."}
            </p>
          )}
        </>
      )}
    </div>
  );
}
