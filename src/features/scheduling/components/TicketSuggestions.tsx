"use client";

import { useTranslations } from "next-intl";
import { useFormats } from "@/features/settings/hooks/useFormats";
import { useEffect } from "react";
import useSWR from "swr";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { fetcher } from "@/lib/http-client";
import { dayInZone } from "@/lib/zoned-time";
import type { TicketDto } from "@/features/tickets/ticket.types";
import { formatSlot, loadWord } from "../scheduling.format";
import { suggestionsKey, type SuggestionsDto } from "../scheduling.types";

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
  const t = useTranslations();
  const { locale } = useFormats();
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
          t,
          now,
          locale,
        )
      : null;

  return (
    <div className="flex flex-col gap-3">
      {planned && (
        <div className="bg-medium-soft text-ink flex items-center gap-2 rounded-xl px-3 py-2 text-sm">
          <Icon name="calendar" size={16} />
          <span className="flex-1">{t("scheduling.suggest.planned", { time: planned })}</span>
          <Button variant="ghost" size="sm" onClick={() => onPlan(null)}>
            {t("tickets.fields.clear")}
          </Button>
        </div>
      )}

      {error ? (
        <p className="text-muted text-sm">{t("scheduling.suggest.failed")}</p>
      ) : !data ? (
        <div
          className="bg-surface-2 h-24 animate-pulse rounded-xl"
          aria-label={t("scheduling.suggest.finding")}
        />
      ) : data.slots.length === 0 ? (
        <p className="text-muted text-sm">
          {data.reason ? t(`scheduling.suggest.noSlot.${data.reason}`) : null}
        </p>
      ) : (
        <>
          <p className="text-faint text-xs">
            {planned ? t("scheduling.suggest.orMove") : t("scheduling.suggest.best")}
          </p>
          <ul className="flex flex-col gap-2" aria-label={t("scheduling.suggest.list")}>
            {data.slots.map((s) => (
              <li
                key={s.start}
                className="border-line flex items-center gap-3 rounded-xl border px-3 py-2"
              >
                <div className="flex-1">
                  <p className="text-sm font-medium">
                    {formatSlot(s, data.timeZone, t, now, locale)}
                  </p>
                  <p className={s.afterDue ? "text-urgent text-xs" : "text-faint text-xs"}>
                    {s.afterDue ? t("scheduling.suggest.afterDue") : loadWord(s.dayLoad, t)}
                  </p>
                </div>
                <Button variant="primary" size="sm" onClick={() => onPlan(s.start)}>
                  {t("scheduling.suggest.plan")}
                </Button>
              </li>
            ))}
          </ul>
          {data.slots.some((s) => s.afterDue) && (
            <p className="text-muted text-xs">{t("scheduling.suggest.allAfterDue")}</p>
          )}
          {data.calendar !== "connected" && (
            <p className="text-faint text-xs">
              {data.calendar === "not_connected"
                ? t("scheduling.suggest.notConnected")
                : t("scheduling.suggest.unavailable")}
            </p>
          )}
        </>
      )}
    </div>
  );
}
