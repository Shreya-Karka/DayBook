"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { errorText } from "../hooks/useWorkspaceTickets";
import { ticketApi } from "../ticket.api";
import type { TicketDto, TicketPriority, TicketStatus } from "../ticket.types";
import {
  DueDateInput,
  EstimateSelect,
  Field,
  inputClass,
  PlannedTimeInput,
  PriorityPicker,
  StatusPicker,
} from "./TicketFields";

const EMPTY = {
  title: "",
  status: "TODO" as TicketStatus,
  priority: "MEDIUM" as TicketPriority,
  dueDate: null as string | null,
  durationMinutes: 60,
  scheduledStart: null as string | null,
};

/** The "New ticket" form. Only the title is required. */
export function NewTicketDialog({
  workspaceId,
  open,
  onClose,
  onCreated,
}: {
  workspaceId: string;
  open: boolean;
  onClose: () => void;
  onCreated: (ticket: TicketDto) => void;
}) {
  const t = useTranslations();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof typeof EMPTY>(key: K, value: (typeof EMPTY)[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  function close() {
    setForm(EMPTY);
    setError(null);
    onClose();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) {
      setError(t("tickets.newDialog.needTitle"));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const ticket = await ticketApi.create(workspaceId, { ...form, title: form.title.trim() });
      onCreated(ticket);
      close();
    } catch (err) {
      setError(errorText(err, t));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} title={t("tickets.newDialog.title")} onClose={close}>
      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        <Field label={t("tickets.fields.title")} htmlFor="new-title">
          <input
            id="new-title"
            autoFocus
            className={inputClass}
            placeholder={t("tickets.newDialog.placeholder")}
            value={form.title}
            maxLength={200}
            onChange={(e) => set("title", e.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "new-error" : undefined}
          />
        </Field>
        <Field label={t("tickets.fields.status")}>
          <StatusPicker value={form.status} onChange={(v) => set("status", v)} />
        </Field>
        <Field label={t("tickets.fields.urgency")}>
          <PriorityPicker value={form.priority} onChange={(v) => set("priority", v)} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t("tickets.fields.dueDate")} htmlFor="new-due">
            <DueDateInput id="new-due" value={form.dueDate} onChange={(v) => set("dueDate", v)} />
          </Field>
          <Field label={t("tickets.fields.estimate")} htmlFor="new-estimate">
            <EstimateSelect
              id="new-estimate"
              value={form.durationMinutes}
              onChange={(v) => set("durationMinutes", v)}
            />
          </Field>
        </div>
        <Field label={t("tickets.fields.plannedFor")} htmlFor="new-planned">
          <PlannedTimeInput
            id="new-planned"
            value={form.scheduledStart}
            onChange={(v) => set("scheduledStart", v)}
          />
        </Field>
        {error && (
          <p id="new-error" role="alert" className="text-urgent text-sm">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={close}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? t("tickets.newDialog.adding") : t("tickets.newDialog.add")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
