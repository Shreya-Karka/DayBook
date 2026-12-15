"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useTranslations } from "next-intl";
import { useFormats } from "@/features/settings/hooks/useFormats";
import { useEffect, useRef, useState } from "react";
import { Button, IconButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { withTicketParam } from "../ticket-link";
import type { UpdateTicketInput } from "../ticket.schemas";
import type { TicketDto } from "../ticket.types";
import { movedLabel } from "../ticket.format";
import { DueChip } from "./DueChip";
import { PriorityPill } from "./PriorityPill";
import { TicketFollowUps } from "./TicketFollowUps";
import { TicketHistory } from "./TicketHistory";
import { TicketNotes } from "./TicketNotes";
import { TicketSuggestions } from "@/features/scheduling/components/TicketSuggestions";
import {
  DueDateInput,
  EstimateSelect,
  Field,
  inputClass,
  PlannedTimeInput,
  PriorityPicker,
  RepeatSelect,
  StatusPicker,
} from "./TicketFields";
import { RepeatChip } from "./RepeatChip";
import { TicketChecklist } from "@/features/checklists/components/TicketChecklist";
import { toDayKey } from "@/lib/dates";

/**
 * The side panel for one ticket. Every field saves the moment it changes;
 * text fields save when you leave them or press Enter. Undo lives in the toast.
 */
export function TicketPanel({
  ticket,
  onClose,
  onChange,
  onDelete,
  onNotesChanged,
  onOpen,
  onFollowUpCreated,
}: {
  ticket: TicketDto | null;
  onClose: () => void;
  onChange: (patch: UpdateTicketInput) => void;
  onDelete: () => void;
  /** Called after a note is added or deleted, so the list's note count can refresh. */
  onNotesChanged: () => void;
  /** Opens another ticket in the panel (a linked one). */
  onOpen: (ticketId: string) => void;
  onFollowUpCreated: (followUp: TicketDto) => void;
}) {
  const panelRef = useRef<HTMLElement>(null);
  const isOpen = Boolean(ticket);
  // With "reduce motion" on, the panel only fades: no slide. Safari could
  // otherwise leave it at its starting place for a moment (DB-263).
  const slide = useReducedMotion() ? 0 : 40;

  // Esc closes the panel. A dialog on top (like "Delete this ticket?") closes
  // first. A field you are typing in is left first, so its change is saved.
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      const active = document.activeElement;
      if (active instanceof HTMLElement && panelRef.current?.contains(active)) active.blur();
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  // Focus moves into the panel when it opens and back to what opened it when
  // it closes, so keyboard and screen reader users keep their place.
  useEffect(() => {
    if (!isOpen) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const frame = requestAnimationFrame(() => panelRef.current?.focus({ preventScroll: true }));
    return () => {
      cancelAnimationFrame(frame);
      if (opener?.isConnected && opener !== document.body) opener.focus({ preventScroll: true });
    };
  }, [isOpen]);

  return (
    <AnimatePresence>
      {ticket && (
        <>
          <motion.div
            className="fixed inset-0 z-40 bg-black/30 md:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            key="panel"
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-label={`${ticket.key}: ${ticket.title}`}
            initial={{ x: slide, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: slide, opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 36 }}
            className="bg-surface border-line shadow-card fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l outline-none"
          >
            <PanelBody
              key={ticket.id}
              ticket={ticket}
              onClose={onClose}
              onChange={onChange}
              onDelete={onDelete}
              onNotesChanged={onNotesChanged}
              onOpen={onOpen}
              onFollowUpCreated={onFollowUpCreated}
            />
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

function PanelBody({
  ticket,
  onClose,
  onChange,
  onDelete,
  onNotesChanged,
  onOpen,
  onFollowUpCreated,
}: {
  ticket: TicketDto;
  onClose: () => void;
  onChange: (patch: UpdateTicketInput) => void;
  onDelete: () => void;
  onNotesChanged: () => void;
  onOpen: (ticketId: string) => void;
  onFollowUpCreated: (followUp: TicketDto) => void;
}) {
  const t = useTranslations();
  const { locale } = useFormats();
  const toast = useToast();
  const [title, setTitle] = useState(ticket.title);
  const [description, setDescription] = useState(ticket.description);

  // Follow changes that come from elsewhere (Undo, the row's status button).
  useEffect(() => setTitle(ticket.title), [ticket.title]);
  useEffect(() => setDescription(ticket.description), [ticket.description]);

  function saveTitle() {
    const next = title.trim();
    if (!next) {
      setTitle(ticket.title);
      return;
    }
    if (next !== ticket.title) onChange({ title: next });
  }
  async function copyLink() {
    const link = withTicketParam(window.location.href, ticket.key);
    try {
      await navigator.clipboard.writeText(link);
      toast({
        message: t("tickets.panel.linkCopied", { key: ticket.key }),
      });
    } catch {
      toast({
        message: t("tickets.panel.copyFailed"),
        tone: "error",
      });
    }
  }
  function saveDescription() {
    if (description !== ticket.description) onChange({ description });
  }

  return (
    <>
      <header className="border-line flex items-center gap-2 border-b px-5 py-3">
        <span className="text-faint font-mono text-xs">{ticket.key}</span>
        <PriorityPill priority={ticket.priority} />
        <DueChip ticket={ticket} />
        <RepeatChip ticket={ticket} />
        {movedLabel(ticket, t) && (
          <span
            className="bg-high-soft text-high inline-flex h-6 items-center rounded-full px-2 text-xs font-medium"
            title={t("tickets.panel.movedTitle")}
          >
            {movedLabel(ticket, t)}
          </span>
        )}
        <span className="flex-1" />
        <IconButton
          aria-label={t("tickets.panel.copyLink", { key: ticket.key })}
          size="sm"
          onClick={() => void copyLink()}
        >
          <Icon name="link" />
        </IconButton>
        <IconButton aria-label={t("tickets.panel.close")} size="sm" onClick={onClose}>
          <Icon name="close" />
        </IconButton>
      </header>

      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 py-5">
        <label className="sr-only" htmlFor="panel-title">
          {t("tickets.fields.title")}
        </label>
        <textarea
          id="panel-title"
          rows={2}
          value={title}
          maxLength={200}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={saveTitle}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.currentTarget.blur();
            }
          }}
          className="font-display focus:bg-surface-2 focus-visible:ring-accent w-full resize-none rounded-xl bg-transparent px-2 py-1 text-xl font-bold outline-none focus-visible:ring-2"
        />

        <Field label={t("tickets.fields.status")}>
          <StatusPicker value={ticket.status} onChange={(status) => onChange({ status })} />
        </Field>
        <Field label={t("tickets.fields.urgency")}>
          <PriorityPicker value={ticket.priority} onChange={(priority) => onChange({ priority })} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t("tickets.fields.dueDate")} htmlFor="panel-due">
            <DueDateInput
              id="panel-due"
              value={ticket.dueDate}
              onChange={(dueDate) => onChange({ dueDate })}
            />
          </Field>
          <Field label={t("tickets.fields.estimate")} htmlFor="panel-estimate">
            <EstimateSelect
              id="panel-estimate"
              value={ticket.durationMinutes}
              onChange={(durationMinutes) => onChange({ durationMinutes })}
            />
          </Field>
        </div>
        <Field label={t("tickets.fields.repeat")} htmlFor="panel-repeat">
          <RepeatSelect
            id="panel-repeat"
            value={ticket.repeat}
            anchorDay={
              ticket.scheduledStart
                ? toDayKey(new Date(ticket.scheduledStart))
                : (ticket.dueDate ?? toDayKey(new Date()))
            }
            onChange={(repeat) => onChange({ repeat })}
          />
          {ticket.repeat && (
            <p className="text-faint text-xs">
              {t("tickets.repeat.nextNote")}
              {ticket.repeat.startsWith("MONTHLY:") &&
                Number(ticket.repeat.slice(8)) > 28 &&
                ` ${t("tickets.repeat.monthEndNote")}`}
            </p>
          )}
        </Field>
        <Field label={t("tickets.fields.plannedFor")} htmlFor="panel-planned">
          <PlannedTimeInput
            id="panel-planned"
            value={ticket.scheduledStart}
            onChange={(scheduledStart) => onChange({ scheduledStart })}
          />
        </Field>
        <Field label={t("tickets.fields.whenToDo")}>
          <TicketSuggestions
            ticket={ticket}
            onPlan={(scheduledStart) => onChange({ scheduledStart })}
          />
        </Field>
        <Field label={t("tickets.fields.details")} htmlFor="panel-description">
          <textarea
            id="panel-description"
            rows={5}
            placeholder={t("tickets.panel.detailsPlaceholder")}
            value={description}
            maxLength={10_000}
            onChange={(e) => setDescription(e.target.value)}
            onBlur={saveDescription}
            className={`${inputClass} h-auto py-2.5`}
          />
        </Field>
        <Field label={t("tickets.fields.checklist")}>
          <TicketChecklist
            ticket={ticket}
            onChanged={onNotesChanged}
            onFollowUpCreated={onFollowUpCreated}
          />
        </Field>
        <Field label={t("tickets.fields.linked")}>
          <TicketFollowUps ticket={ticket} onOpen={onOpen} onCreated={onFollowUpCreated} />
        </Field>
        <Field label={t("tickets.fields.notes")}>
          <TicketNotes ticketId={ticket.id} onCountChange={onNotesChanged} />
        </Field>
        <Field label={t("tickets.fields.history")}>
          <TicketHistory ticketId={ticket.id} version={ticket.updatedAt} />
        </Field>
      </div>

      <footer className="border-line flex items-center justify-between border-t px-5 py-3">
        <span className="text-faint text-xs">
          {t("tickets.panel.created", {
            date: new Date(ticket.createdAt).toLocaleDateString(locale, {
              month: "short",
              day: "numeric",
            }),
          })}
        </span>
        <Button variant="ghost" size="sm" onClick={onDelete} className="hover:text-urgent">
          <Icon name="trash" size={16} />
          {t("common.delete")}
        </Button>
      </footer>
    </>
  );
}
