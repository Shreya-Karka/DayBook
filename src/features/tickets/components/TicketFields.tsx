"use client";

import { Segmented, type SegmentOption } from "@/components/ui/Segmented";
import { ESTIMATE_OPTIONS, estimateLabel } from "../ticket.format";
import {
  PRIORITY_LABEL,
  STATUS_LABEL,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  type TicketPriority,
  type TicketStatus,
} from "../ticket.types";

/** Form pieces shared by the "New ticket" dialog and the ticket panel. */

const statusOptions: SegmentOption<TicketStatus>[] = TICKET_STATUSES.map((s) => ({
  value: s,
  label: STATUS_LABEL[s],
}));

const PRIORITY_ACTIVE: Record<TicketPriority, string> = {
  URGENT: "bg-urgent text-white shadow-sm",
  HIGH: "bg-high text-white shadow-sm",
  MEDIUM: "bg-medium text-white shadow-sm",
  LOW: "bg-low text-white shadow-sm",
};
const priorityOptions: SegmentOption<TicketPriority>[] = [...TICKET_PRIORITIES]
  .reverse()
  .map((p) => ({ value: p, label: PRIORITY_LABEL[p], activeClass: PRIORITY_ACTIVE[p] }));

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

export const inputClass =
  "h-11 w-full rounded-xl border border-line bg-surface px-3 text-[15px] outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/30";

export function StatusPicker({
  value,
  onChange,
}: {
  value: TicketStatus;
  onChange: (v: TicketStatus) => void;
}) {
  return <Segmented label="Status" value={value} options={statusOptions} onChange={onChange} />;
}

export function PriorityPicker({
  value,
  onChange,
}: {
  value: TicketPriority;
  onChange: (v: TicketPriority) => void;
}) {
  return <Segmented label="Urgency" value={value} options={priorityOptions} onChange={onChange} />;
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
          Clear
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
          {estimateLabel(m)}
        </option>
      ))}
    </select>
  );
}
