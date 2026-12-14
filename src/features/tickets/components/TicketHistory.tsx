"use client";

import { useEffect } from "react";
import useSWR from "swr";
import { fetcher } from "@/lib/http-client";
import { ticketKeys } from "../ticket.api";
import { describeEvent, timeAgo } from "../ticket.format";
import type { TicketDetailDto } from "../ticket.types";

/**
 * Everything that happened to a ticket, newest first. It reloads whenever the
 * ticket changes (`version` is the ticket's updatedAt), so a new line appears
 * right after each edit.
 */
export function TicketHistory({ ticketId, version }: { ticketId: string; version: string }) {
  const { data, error, mutate } = useSWR<TicketDetailDto>(ticketKeys.detail(ticketId), fetcher);

  useEffect(() => {
    void mutate();
  }, [version, mutate]);

  if (error) return <p className="text-muted text-sm">History didn&apos;t load.</p>;
  if (!data)
    return (
      <div className="bg-surface-2 h-16 animate-pulse rounded-xl" aria-label="Loading history" />
    );
  if (data.events.length === 0) return <p className="text-faint text-sm">No changes yet.</p>;

  const now = new Date();
  return (
    <ol className="border-line flex flex-col gap-3 border-l pl-4">
      {data.events.map((e) => (
        <li key={e.id} className="relative text-sm">
          <span
            className="bg-faint absolute top-1.5 -left-[21px] size-2 rounded-full"
            aria-hidden="true"
          />
          <p>{describeEvent(e, now)}</p>
          <p className="text-faint text-xs">
            {e.actorName ?? "Someone"} ·{" "}
            <time dateTime={e.createdAt} title={new Date(e.createdAt).toLocaleString()}>
              {timeAgo(e.createdAt, now)}
            </time>
          </p>
        </li>
      ))}
    </ol>
  );
}
