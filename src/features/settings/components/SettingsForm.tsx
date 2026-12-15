"use client";

import { useTranslations } from "next-intl";
import { useFormats } from "@/features/settings/hooks/useFormats";
import {
  CLOCKS,
  isClock,
  isWeekStart,
  regionWeekStart,
  resolveFormats,
  type WeekStart,
} from "@/i18n/formats";
import { useRegion } from "@/i18n/RegionProvider";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/input";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { formatDuration, hhmmToMinutes, minutesToHHMM } from "@/lib/dates";
import { ApiError, apiFetch, fetcher, jsonBody } from "@/lib/http-client";
import { LOCALES, LOCALE_NAMES, isLocale } from "@/i18n/config";
import { writeLocaleCookie } from "@/i18n/locale-cookie";
import { checkWorkingHours, workMinutesPerDay } from "../settings.rules";
import { settingsKey, type UserSettingsDto } from "../settings.types";

// Values are 0 = Sunday ... 6 = Saturday; daysFrom() orders them from the week start.
const DAY_VALUES = [0, 1, 2, 3, 4, 5, 6];

/** The weekdays in the person's order: from Monday, or from Sunday (DB-162). */
const daysFrom = (first: WeekStart) => DAY_VALUES.map((_, i) => (first + i) % 7);

/** A sample time, 2:30 PM, written with a given locale. */
const SAMPLE = new Date(Date.UTC(2023, 0, 2, 14, 30));
const sampleTime = (locale: string) =>
  new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(
    SAMPLE,
  );

/** The weekday's name in the person's language. January 1, 2023 was a Sunday. */
const dayName = (value: number, locale: string, width: "short" | "long") =>
  new Intl.DateTimeFormat(locale, { weekday: width, timeZone: "UTC" }).format(
    Date.UTC(2023, 0, 1 + value),
  );
const DEFAULT_LUNCH = { start: 12 * 60, end: 13 * 60 };

function allTimeZones(current: string): string[] {
  const list =
    typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
  return list.includes(current) ? list : [current, ...list];
}

/**
 * Working days, hours, lunch and time zone. Plans in later screens fit
 * inside these hours. Nothing saves until you press Save, so you can try
 * things out; the same checks as the server run as you type.
 */
export function SettingsForm() {
  const t = useTranslations("settings");
  const tAll = useTranslations();
  const { locale, weekStart } = useFormats();
  const region = useRegion() ?? locale;
  const router = useRouter();
  const { data, error, mutate } = useSWR<UserSettingsDto>(settingsKey, fetcher);
  const toast = useToast();
  const [draft, setDraft] = useState<UserSettingsDto | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data && !draft) setDraft(data);
  }, [data, draft]);

  const browserZone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone, []);
  const zones = useMemo(
    () => allTimeZones(draft?.timeZone ?? browserZone),
    [draft?.timeZone, browserZone],
  );

  if (error) {
    return (
      <div role="alert" className="bg-urgent-soft text-urgent rounded-2xl px-5 py-4 text-sm">
        {t("failed")}
      </div>
    );
  }
  if (!draft || !data) {
    return <div className="bg-surface-2 h-64 animate-pulse rounded-2xl" aria-busy="true" />;
  }

  const problem = checkWorkingHours(draft);
  const hasLunch = draft.lunchStartMin !== null;
  const changed = JSON.stringify(draft) !== JSON.stringify(data);
  const set = (patch: Partial<UserSettingsDto>) => setDraft({ ...draft, ...patch });

  const toggleDay = (day: number) => {
    const on = draft.workDays.includes(day);
    if (on && draft.workDays.length === 1) return; // keep at least one day
    set({ workDays: on ? draft.workDays.filter((d) => d !== day) : [...draft.workDays, day] });
  };

  async function save() {
    if (!draft || !data || problem) return;
    setSaving(true);
    try {
      const patch: Record<string, unknown> = {
        workDays: draft.workDays,
        workdayStartMin: draft.workdayStartMin,
        workdayEndMin: draft.workdayEndMin,
        lunchStartMin: draft.lunchStartMin,
        lunchEndMin: draft.lunchEndMin,
      };
      // Only send the zone when it was picked here, so it becomes "your choice".
      if (draft.timeZone !== data.timeZone) patch.timeZone = draft.timeZone;
      const languageChanged = draft.locale !== data.locale;
      if (languageChanged) patch.locale = draft.locale;
      if (draft.clock !== data.clock) patch.clock = draft.clock;
      if (draft.weekStart !== data.weekStart) patch.weekStart = draft.weekStart;
      const saved = await apiFetch<UserSettingsDto>(settingsKey, {
        method: "PATCH",
        body: jsonBody(patch),
      });
      await mutate(saved, { revalidate: false });
      setDraft(saved);
      toast({ message: t("saved") });
      if (languageChanged) {
        // Draw every screen again in the new language.
        writeLocaleCookie(saved.locale);
        router.refresh();
      }
    } catch (err) {
      toast({
        message: err instanceof ApiError && err.message ? err.message : tAll("errors.didntSave"),
        tone: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  const days = draft.workDays.length;
  const perDay = workMinutesPerDay(draft);

  return (
    <form
      className="flex max-w-2xl flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <Section title={t("days.title")} hint={t("days.hint")}>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("days.title")}>
          {daysFrom(draft.weekStart ?? weekStart).map((value) => {
            const on = draft.workDays.includes(value);
            return (
              <button
                key={value}
                type="button"
                aria-pressed={on}
                title={dayName(value, locale, "long")}
                onClick={() => toggleDay(value)}
                className={cn(
                  "h-11 min-w-14 rounded-xl border px-3 text-sm font-semibold transition",
                  on
                    ? "border-accent bg-accent text-accent-ink"
                    : "border-line bg-surface text-muted hover:text-ink",
                )}
              >
                {dayName(value, locale, "short")}
              </button>
            );
          })}
        </div>
      </Section>

      <Section title={t("hours.title")} hint={t("hours.hint")}>
        <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
          <TimeField
            id="start"
            label={t("hours.starts")}
            value={draft.workdayStartMin}
            onChange={(v) => set({ workdayStartMin: v })}
          />
          <TimeField
            id="end"
            label={t("hours.ends")}
            value={draft.workdayEndMin}
            onChange={(v) => set({ workdayEndMin: v })}
          />
        </div>
        <label className="mt-4 flex min-h-11 items-center gap-3 text-[15px]">
          <input
            type="checkbox"
            className="accent-accent size-5"
            checked={hasLunch}
            onChange={(e) =>
              set(
                e.target.checked
                  ? { lunchStartMin: DEFAULT_LUNCH.start, lunchEndMin: DEFAULT_LUNCH.end }
                  : { lunchStartMin: null, lunchEndMin: null },
              )
            }
          />
          {t("hours.lunch")}
        </label>
        {hasLunch && (
          <div className="mt-3 grid grid-cols-2 gap-3 sm:max-w-sm">
            <TimeField
              id="lunch-start"
              label={t("hours.lunchFrom")}
              value={draft.lunchStartMin ?? DEFAULT_LUNCH.start}
              onChange={(v) => set({ lunchStartMin: v })}
            />
            <TimeField
              id="lunch-end"
              label={t("hours.lunchUntil")}
              value={draft.lunchEndMin ?? DEFAULT_LUNCH.end}
              onChange={(v) => set({ lunchEndMin: v })}
            />
          </div>
        )}
        <p
          className={cn("mt-3 text-sm", problem ? "text-urgent" : "text-muted")}
          aria-live="polite"
        >
          {problem
            ? tAll(`errors.hours.${problem}`)
            : t("hours.summary", {
                perDay: formatDuration(perDay, locale),
                perWeek: formatDuration(perDay * days, locale),
              })}
        </p>
      </Section>

      <Section
        title={t("zone.title")}
        hint={draft.timeZoneSetByUser ? t("zone.picked") : t("zone.following")}
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <select
            aria-label={t("zone.label")}
            className={cn(inputClass, "sm:max-w-xs")}
            value={draft.timeZone}
            onChange={(e) => set({ timeZone: e.target.value })}
          >
            {zones.map((z) => (
              <option key={z} value={z}>
                {z.replaceAll("_", " ")}
              </option>
            ))}
          </select>
          {browserZone && draft.timeZone !== browserZone && (
            <Button variant="ghost" onClick={() => set({ timeZone: browserZone })}>
              {t("zone.useDevice", { zone: browserZone.replaceAll("_", " ") })}
            </Button>
          )}
        </div>
      </Section>

      <Section title={t("language.title")} hint={t("language.hint")}>
        <select
          aria-label={t("language.label")}
          className={cn(inputClass, "sm:max-w-xs")}
          value={draft.locale ?? ""}
          onChange={(e) => set({ locale: isLocale(e.target.value) ? e.target.value : null })}
        >
          <option value="">{t("language.browser")}</option>
          {LOCALES.map((l) => (
            <option key={l} value={l} lang={l}>
              {LOCALE_NAMES[l]}
            </option>
          ))}
        </select>
      </Section>

      <Section title={t("format.title")} hint={t("format.hint")}>
        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted">{t("format.clock")}</span>
            <select
              className={inputClass}
              value={draft.clock ?? ""}
              onChange={(e) => set({ clock: isClock(e.target.value) ? e.target.value : null })}
            >
              <option value="">{t("format.clockRegion", { example: sampleTime(region) })}</option>
              {CLOCKS.map((c) => (
                <option key={c} value={c}>
                  {t(`format.clock${c}`, {
                    example: sampleTime(resolveFormats(region, { clock: c }).locale),
                  })}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted">{t("format.weekStart")}</span>
            <select
              className={inputClass}
              value={draft.weekStart ?? ""}
              onChange={(e) => {
                const n = Number(e.target.value);
                set({ weekStart: e.target.value !== "" && isWeekStart(n) ? n : null });
              }}
            >
              <option value="">
                {t("format.weekStartRegion", {
                  day: dayName(regionWeekStart(region), locale, "long"),
                })}
              </option>
              {[1, 0].map((d) => (
                <option key={d} value={d}>
                  {dayName(d, locale, "long")}
                </option>
              ))}
            </select>
          </label>
        </div>
      </Section>

      <div className="flex items-center gap-3">
        <Button type="submit" variant="primary" disabled={!changed || Boolean(problem) || saving}>
          {saving ? t("saving") : tAll("common.save")}
        </Button>
        {changed && (
          <Button variant="ghost" onClick={() => setDraft(data)}>
            {t("undo")}
          </Button>
        )}
      </div>
    </form>
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-line bg-surface rounded-2xl border p-5">
      <h2 className="font-display text-lg font-semibold">{title}</h2>
      <p className="text-muted mb-4 text-sm">{hint}</p>
      {children}
    </section>
  );
}

function TimeField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  onChange: (minutes: number) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-muted text-xs font-semibold tracking-wide uppercase">
        {label}
      </label>
      <input
        id={id}
        type="time"
        step={900}
        className={inputClass}
        value={minutesToHHMM(value)}
        onChange={(e) => e.target.value && onChange(hhmmToMinutes(e.target.value))}
      />
    </div>
  );
}
