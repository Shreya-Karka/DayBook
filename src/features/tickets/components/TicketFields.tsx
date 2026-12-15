"use client";

import { useState } from "react";
import useSWR from "swr";
import { Segmented, type SegmentOption } from "@/components/ui/Segmented";
import { cn } from "@/lib/cn";
import { fetcher } from "@/lib/http-client";
import { dayInZone } from "@/lib/zoned-time";
import { settingsKey, type UserSettingsDto } from "@/features/settings/settings.types";
import { fromPlannedParts, toPlannedParts, type PlannedParts } from "../planned-time";
import { ESTIMATE_OPTIONS, estimateLabel, repeatLabel } from "../ticket.format";
import {
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  type TicketPriority,
  type TicketStatus,
} from "../ticket.types";

/** Form pieces shared by the "New ticket" dialog and the ticket panel. */

const PRIORITY_ACTIVE: Record<TicketPriority, string> = {
  URGENT: "bg-urgent text-canvas shadow-sm",
  HIGH: "bg-high text-canvas shadow-sm",
  MEDIUM: "bg-medium text-canvas shadow-sm",
  LOW: "bg-low text-canvas shadow-sm",
};
/** Low to urgent, left to right. */
const PRIORITIES_LOW_FIRST = [...TICKET_PRIORITIES].reverse();

export function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      {htmlFor ? (
        <label
          htmlFor={htmlFor}
          className="text-muted text-xs font-semibold tracking-wide uppercase"
        >
          {label}
        </label>
      ) : (
        <span className="text-muted text-xs font-semibold tracking-wide uppercase">{label}</span>
      )}
      {children}
    </div>
  );
}

export { inputClass } from "@/components/ui/input";
import { inputClass } from "@/components/ui/input";
import { useTranslations } from "next-intl";
import { useFormats } from "@/features/settings/hooks/useFormats";

export function StatusPicker({
  value,
  onChange,
}: {
  value: TicketStatus;
  onChange: (v: TicketStatus) => void;
}) {
  const t = useTranslations("tickets");
  const options: SegmentOption<TicketStatus>[] = TICKET_STATUSES.map((s) => ({
    value: s,
    label: t(`status.${s}`),
  }));
  return (
    <Segmented label={t("fields.status")} value={value} options={options} onChange={onChange} />
  );
}

export function PriorityPicker({
  value,
  onChange,
}: {
  value: TicketPriority;
  onChange: (v: TicketPriority) => void;
}) {
  const t = useTranslations("tickets");
  const options: SegmentOption<TicketPriority>[] = PRIORITIES_LOW_FIRST.map((p) => ({
    value: p,
    label: t(`priority.${p}`),
    activeClass: PRIORITY_ACTIVE[p],
  }));
  return (
    <Segmented label={t("fields.urgency")} value={value} options={options} onChange={onChange} />
  );
}

export function DueDateInput({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string | null;
  onChange: (v: string | null) => void;
}) {
  const t = useTranslations("tickets.fields");
  return (
    <div className="flex gap-2">
      <input
        id={id}
        type="date"
        className={inputClass}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange(null)}
          className="text-muted hover:text-ink hover:bg-surface-2 h-11 shrink-0 rounded-xl px-3 text-sm"
        >
          {t("clear")}
        </button>
      )}
    </div>
  );
}

export function EstimateSelect({
  id,
  value,
  onChange,
}: {
  id: string;
  value: number;
  onChange: (v: number) => void;
}) {
  const { locale } = useFormats();
  const options: number[] = ESTIMATE_OPTIONS.includes(value as (typeof ESTIMATE_OPTIONS)[number])
    ? [...ESTIMATE_OPTIONS]
    : [...ESTIMATE_OPTIONS, value].sort((a, b) => a - b);
  return (
    <select
      id={id}
      className={inputClass}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
    >
      {options.map((m) => (
        <option key={m} value={m}>
          {estimateLabel(m, locale)}
        </option>
      ))}
    </select>
  );
}

/**
 * How a ticket repeats (DB-199). The weekly and monthly choices follow the
 * ticket's own day, so "Every Tuesday" is offered for a Tuesday ticket.
 */
export function RepeatSelect({
  id,
  value,
  anchorDay,
  onChange,
}: {
  id: string;
  value: string | null;
  /** The ticket's day as YYYY-MM-DD: planned day, else due day, else today. */
  anchorDay: string;
  onChange: (v: string | null) => void;
}) {
  const t = useTranslations();
  const { locale } = useFormats();
  const weekday = new Date(`${anchorDay}T00:00:00Z`).getUTCDay();
  const dayOfMonth = Number(anchorDay.slice(8, 10));
  const choices = ["DAILY", "WEEKDAYS", `WEEKLY:${weekday}`, `MONTHLY:${dayOfMonth}`];
  if (value && !choices.includes(value)) choices.push(value);
  return (
    <select
      id={id}
      className={inputClass}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value || null)}
    >
      <option value="">{t("tickets.repeat.none")}</option>
      {choices.map((rule) => (
        <option key={rule} value={rule}>
          {repeatLabel(rule, t, locale)}
        </option>
      ))}
    </select>
  );
}

/** The person's time zone from Settings, or the browser's until Settings load. */
function usePlanTimeZone(): string {
  const { data } = useSWR<UserSettingsDto>(settingsKey, fetcher);
  return data?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? "UTC";
}

/**
 * "Planned for" (DB-217): pick the day and time to do the ticket yourself,
 * on your own clock. A day with no time starts at 9:00; a time with no day
 * means today. Clearing the day, or pressing Clear, takes the time off.
 */
export function PlannedTimeInput({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string | null;
  onChange: (v: string | null) => void;
}) {
  const t = useTranslations("tickets.fields");
  const timeZone = usePlanTimeZone();
  const [parts, setParts] = useState<PlannedParts>(() => toPlannedParts(value, timeZone));
  // Follow changes made elsewhere, like a drag on the calendar or a suggested time.
  const [shown, setShown] = useState({ value, timeZone });
  if (shown.value !== value || shown.timeZone !== timeZone) {
    setShown({ value, timeZone });
    setParts(toPlannedParts(value, timeZone));
  }

  function save(next: PlannedParts) {
    setParts(next);
    if (!next.day) {
      if (value) onChange(null);
      return;
    }
    const iso = fromPlannedParts(next, timeZone);
    if (iso && iso !== value) onChange(iso);
  }

  return (
    <div className="flex flex-wrap gap-2">
      <input
        id={id}
        type="date"
        className={cn(inputClass, "min-w-0 flex-1 basis-40")}
        value={parts.day}
        onChange={(e) => save({ ...parts, day: e.target.value })}
      />
      <input
        type="time"
        aria-label={t("plannedTime")}
        className={cn(inputClass, "w-32 shrink-0")}
        value={parts.time}
        onChange={(e) =>
          save({ day: parts.day || dayInZone(new Date(), timeZone), time: e.target.value })
        }
      />
      {value && (
        <button
          type="button"
          onClick={() => save({ day: "", time: "" })}
          aria-label={t("clearPlanned")}
          className="text-muted hover:text-ink hover:bg-surface-2 h-11 shrink-0 rounded-xl px-3 text-sm"
        >
          {t("clear")}
        </button>
      )}
    </div>
  );
}
