"use client";

import { useEffect } from "react";
import useSWR from "swr";
import { fetcher } from "@/lib/http-client";
import { ticketKeys } from "../ticket.api";
import { describeEvent, timeAgo } from "../ticket.format";
import type { TicketDetailDto } from "../ticket.types";
import { useTranslations } from "next-intl";
import { useFormats } from "@/features/settings/hooks/useFormats";

/**
 * Everything that happened to a ticket, newest first. It reloads whenever the
 * ticket changes (`version` is the ticket's updatedAt), so a new line appears
 * right after each edit.
 */
export function TicketHistory({ ticketId, version }: { ticketId: string; version: string }) {
  const t = useTranslations();
  const { locale } = useFormats();
  const { data, error, mutate } = useSWR<TicketDetailDto>(ticketKeys.detail(ticketId), fetcher);

  useEffect(() => {
    void mutate();
  }, [version, mutate]);

  if (error) return <p className="text-muted text-sm">{t("tickets.historyFailed")}</p>;
  if (!data)
    return (
      <div
        className="bg-surface-2 h-16 animate-pulse rounded-xl"
        aria-label={t("tickets.historyLoading")}
      />
    );
  if (data.events.length === 0)
    return <p className="text-faint text-sm">{t("tickets.noChanges")}</p>;

  const now = new Date();
  return (
    <ol className="border-line flex flex-col gap-3 border-l pl-4">
      {data.events.map((e) => (
        <li key={e.id} className="relative text-sm">
          <span
            className="bg-faint absolute top-1.5 -left-[21px] size-2 rounded-full"
            aria-hidden="true"
          />
          <p>{describeEvent(e, t, now, locale)}</p>
          <p className="text-faint text-xs">
            {e.actorName ?? t("tickets.someone")} ·{" "}
            <time dateTime={e.createdAt} title={new Date(e.createdAt).toLocaleString(locale)}>
              {timeAgo(e.createdAt, t, now, locale)}
            </time>
          </p>
        </li>
      ))}
    </ol>
  );
}
