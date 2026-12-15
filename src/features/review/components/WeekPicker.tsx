"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import useSWR from "swr";
import { Button, IconButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { fetcher } from "@/lib/http-client";
import { addDayKey, dayInZone } from "@/lib/zoned-time";
import { weekStart } from "@/features/calendar-view/calendar-view";
import { useFormats } from "@/features/settings/hooks/useFormats";
import { settingsKey, type UserSettingsDto } from "@/features/settings/settings.types";

/** "Dec 7 – 13" (or across months and years as needed), from day keys. */
export function weekLabel(first: string, last: string, locale: string): string {
  const d = (k: string) => new Date(`${k}T12:00:00Z`);
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).formatRange(d(first), d(last));
}

/**
 * The week a look-back screen shows: this week until the person picks
 * another. Weeks start on the person's Monday or Sunday, in their time
 * zone. `ready` is false until their settings have loaded.
 */
export function useChosenWeek() {
  const { locale, weekStart: firstDay } = useFormats();
  const { data: settings } = useSWR<UserSettingsDto>(settingsKey, fetcher);
  const today = dayInZone(new Date(), settings?.timeZone ?? "UTC");
  const thisWeek = weekStart(today, firstDay);
  const [chosen, setChosen] = useState<string | null>(null);
  const week = chosen ?? thisWeek;
  return {
    ready: Boolean(settings),
    week,
    thisWeek,
    isThisWeek: week === thisWeek,
    label: weekLabel(week, addDayKey(week, 6), locale),
    locale,
    setChosen,
  };
}

/** Previous and next week buttons, with the week's dates between them. */
export function WeekPicker({ picker }: { picker: ReturnType<typeof useChosenWeek> }) {
  const t = useTranslations("review");
  const { week, thisWeek, isThisWeek, label, setChosen } = picker;
  return (
    <div className="mt-1 flex items-center gap-1">
      <IconButton
        aria-label={t("previous")}
        size="sm"
        onClick={() => setChosen(addDayKey(week, -7))}
      >
        <Icon name="chevronLeft" size={16} />
      </IconButton>
      <p className="text-muted min-w-32 text-center text-sm font-medium" aria-live="polite">
        {isThisWeek ? t("thisWeek", { week: label }) : label}
      </p>
      <IconButton
        aria-label={t("next")}
        size="sm"
        disabled={isThisWeek || week > thisWeek}
        onClick={() => setChosen(addDayKey(week, 7))}
      >
        <Icon name="chevronRight" size={16} />
      </IconButton>
      {!isThisWeek && (
        <Button size="sm" variant="ghost" onClick={() => setChosen(null)}>
          {t("backToThisWeek")}
        </Button>
      )}
    </div>
  );
}
