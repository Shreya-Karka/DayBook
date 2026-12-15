"use client";

import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/input";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { formatDuration, hhmmToMinutes, minutesToHHMM } from "@/lib/dates";
import { ApiError, apiFetch, fetcher, jsonBody } from "@/lib/http-client";
import { checkWorkingHours, workMinutesPerDay } from "../settings.rules";
import { settingsKey, type UserSettingsDto } from "../settings.types";

// Monday first, the way most work weeks are read. Values are 0 = Sunday.
const DAYS = [
  { value: 1, short: "Mon", long: "Monday" },
  { value: 2, short: "Tue", long: "Tuesday" },
  { value: 3, short: "Wed", long: "Wednesday" },
  { value: 4, short: "Thu", long: "Thursday" },
  { value: 5, short: "Fri", long: "Friday" },
  { value: 6, short: "Sat", long: "Saturday" },
  { value: 0, short: "Sun", long: "Sunday" },
];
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
        Settings didn&apos;t load. Check your connection and refresh the page.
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
      const saved = await apiFetch<UserSettingsDto>(settingsKey, {
        method: "PATCH",
        body: jsonBody(patch),
      });
      await mutate(saved, { revalidate: false });
      setDraft(saved);
      toast({ message: "Settings saved" });
    } catch (err) {
      toast({
        message: err instanceof ApiError ? err.message : "That didn't save. Please try again.",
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
      <Section title="Working days" hint="Plans only use these days.">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Working days">
          {DAYS.map((d) => {
            const on = draft.workDays.includes(d.value);
            return (
              <button
                key={d.value}
                type="button"
                aria-pressed={on}
                aria-label={d.long}
                onClick={() => toggleDay(d.value)}
                className={cn(
                  "h-11 min-w-14 rounded-xl border px-3 text-sm font-semibold transition",
                  on
                    ? "border-accent bg-accent text-accent-ink"
                    : "border-line bg-surface text-muted hover:text-ink",
                )}
              >
                {d.short}
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Working hours" hint="When your workday starts and ends.">
        <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
          <TimeField
            id="start"
            label="Starts"
            value={draft.workdayStartMin}
            onChange={(v) => set({ workdayStartMin: v })}
          />
          <TimeField
            id="end"
            label="Ends"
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
          Keep a lunch break free
        </label>
        {hasLunch && (
          <div className="mt-3 grid grid-cols-2 gap-3 sm:max-w-sm">
            <TimeField
              id="lunch-start"
              label="Lunch from"
              value={draft.lunchStartMin ?? DEFAULT_LUNCH.start}
              onChange={(v) => set({ lunchStartMin: v })}
            />
            <TimeField
              id="lunch-end"
              label="Lunch until"
              value={draft.lunchEndMin ?? DEFAULT_LUNCH.end}
              onChange={(v) => set({ lunchEndMin: v })}
            />
          </div>
        )}
        <p
          className={cn("mt-3 text-sm", problem ? "text-urgent" : "text-muted")}
          aria-live="polite"
        >
          {problem ??
            `${formatDuration(perDay)} of work a day, ${formatDuration(perDay * days)} a week.`}
        </p>
      </Section>

      <Section
        title="Time zone"
        hint={
          draft.timeZoneSetByUser
            ? "You picked this zone. It stays the same when you travel."
            : "Following this device. Pick one to keep it fixed."
        }
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <select
            aria-label="Time zone"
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
              Use this device&apos;s ({browserZone.replaceAll("_", " ")})
            </Button>
          )}
        </div>
      </Section>

      <div className="flex items-center gap-3">
        <Button type="submit" variant="primary" disabled={!changed || Boolean(problem) || saving}>
          {saving ? "Saving…" : "Save"}
        </Button>
        {changed && (
          <Button variant="ghost" onClick={() => setDraft(data)}>
            Undo changes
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
