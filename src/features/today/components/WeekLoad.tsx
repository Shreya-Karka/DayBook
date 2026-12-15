"use client";

import { useTranslations } from "next-intl";
import { useFormats } from "@/features/settings/hooks/useFormats";
import { cn } from "@/lib/cn";
import { formatDuration } from "@/lib/dates";
import type { DayLoadDto } from "@/features/scheduling/scheduling.types";
import { loadPercent, mostOpenDay, weekdayWord } from "../today";

/**
 * How full each of the next seven days is, as bars (DB-33). Answers "which
 * day is good for this?" at a glance; the most open working day is tagged.
 */
export function WeekLoad({
  week,
  today,
  timeZone,
}: {
  week: DayLoadDto[];
  today: string;
  timeZone: string;
}) {
  const t = useTranslations();
  const { locale } = useFormats();
  const best = mostOpenDay(week);
  return (
    <ol className="grid grid-cols-7 gap-1" aria-label={t("today.load.weekLabel")}>
      {week.map((d) => {
        const pct = loadPercent(d);
        const name = weekdayWord(d.day, today, timeZone, t, locale);
        const words =
          pct === null
            ? d.plannedMinutes > 0
              ? t("today.load.dayOffPlanned", {
                  duration: formatDuration(d.plannedMinutes, locale),
                })
              : t("today.load.dayOff")
            : t("today.load.ofPlanned", {
                planned: formatDuration(d.plannedMinutes, locale),
                capacity: formatDuration(d.capacityMinutes, locale),
              });
        return (
          <li
            key={d.day}
            className="flex flex-col items-center gap-1.5 py-1"
            title={t("today.load.dayWords", { day: name, words })}
            aria-label={t(d.day === best ? "today.load.mostOpen" : "today.load.dayWords", {
              day: name,
              words,
            })}
          >
            <span
              className={cn("text-xs font-medium", d.day === today ? "text-ink" : "text-muted")}
            >
              {name}
            </span>
            <span className="bg-surface-3 relative flex h-16 w-3 items-end overflow-hidden rounded-full">
              {pct !== null && (
                <span
                  className={cn(
                    "w-full rounded-full transition-all",
                    d.overMinutes > 0 || pct > 85
                      ? "bg-urgent"
                      : pct > 60
                        ? "bg-high"
                        : "bg-medium",
                  )}
                  style={{ height: `${Math.max(pct, 4)}%` }}
                />
              )}
            </span>
            <span
              aria-hidden
              className={cn(
                "h-4 text-center text-[10px] leading-tight font-semibold tracking-wide uppercase",
                d.day === best ? "text-ink" : "text-transparent",
              )}
            >
              {d.day === best ? t("today.load.open") : "·"}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
