"use client";

import { useTranslations } from "next-intl";
import { useFormats } from "@/features/settings/hooks/useFormats";
import { useState } from "react";
import useSWR from "swr";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { fetcher } from "@/lib/http-client";
import { errorText } from "../hooks/useWorkspaceTickets";
import { ticketApi, ticketKeys } from "../ticket.api";
import { timeAgo } from "../ticket.format";
import type { NoteDto, TicketDetailDto } from "../ticket.types";
import { NoteText } from "./NoteText";
import { inputClass } from "./TicketFields";

/**
 * Notes on a ticket, newest first. Anyone in the workspace can read them;
 * only the person who wrote a note can edit or delete it.
 */
export function TicketNotes({
  ticketId,
  onCountChange,
}: {
  ticketId: string;
  onCountChange: () => void;
}) {
  const t = useTranslations();
  const key = ticketKeys.detail(ticketId);
  const { data, mutate } = useSWR<TicketDetailDto>(key, fetcher);
  const toast = useToast();
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);

  const setNotes = (fn: (notes: NoteDto[]) => NoteDto[]) =>
    mutate((d) => (d ? { ...d, notes: fn(d.notes) } : d), { revalidate: false });

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    setSaving(true);
    try {
      const note = await ticketApi.addNote(ticketId, body);
      await setNotes((notes) => [note, ...notes]);
      setDraft("");
      onCountChange();
    } catch (err) {
      toast({ message: errorText(err, t), tone: "error" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <form onSubmit={add} className="flex flex-col gap-2">
        <label htmlFor={`note-${ticketId}`} className="sr-only">
          {t("tickets.notes.add")}
        </label>
        <textarea
          id={`note-${ticketId}`}
          rows={2}
          value={draft}
          maxLength={5_000}
          placeholder={t("tickets.notes.placeholder")}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey))
              e.currentTarget.form?.requestSubmit();
          }}
          className={`${inputClass} h-auto py-2.5`}
        />
        {draft.trim() && (
          <div className="flex justify-end">
            <Button type="submit" size="sm" variant="primary" disabled={saving}>
              {saving ? t("tickets.notes.adding") : t("tickets.notes.addButton")}
            </Button>
          </div>
        )}
      </form>

      {!data ? (
        <div
          className="bg-surface-2 h-12 animate-pulse rounded-xl"
          aria-label={t("tickets.notes.loading")}
        />
      ) : data.notes.length === 0 ? (
        <p className="text-faint text-sm">{t("tickets.notes.none")}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {data.notes.map((n) => (
            <NoteItem
              key={n.id}
              note={n}
              onSaved={(saved) =>
                setNotes((notes) => notes.map((x) => (x.id === saved.id ? saved : x)))
              }
              onDeleted={() => {
                void setNotes((notes) => notes.filter((x) => x.id !== n.id));
                onCountChange();
              }}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function NoteItem({
  note,
  onSaved,
  onDeleted,
}: {
  note: NoteDto;
  onSaved: (n: NoteDto) => void;
  onDeleted: () => void;
}) {
  const t = useTranslations();
  const { locale } = useFormats();
  const toast = useToast();
  const [mode, setMode] = useState<"view" | "edit" | "confirm">("view");
  const [text, setText] = useState(note.body);
  const [busy, setBusy] = useState(false);

  async function save() {
    const body = text.trim();
    if (!body) return;
    setBusy(true);
    try {
      onSaved(await ticketApi.updateNote(note.id, body));
      setMode("view");
    } catch (err) {
      toast({ message: errorText(err, t), tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await ticketApi.removeNote(note.id);
      onDeleted();
      toast({ message: t("tickets.notes.deleted") });
    } catch (err) {
      toast({ message: errorText(err, t), tone: "error" });
      setBusy(false);
    }
  }

  const now = new Date();
  return (
    <li className="bg-surface-2 rounded-xl px-3 py-2.5">
      <div className="text-faint mb-1 flex items-center gap-2 text-xs">
        <span className="text-muted font-medium">{note.authorName ?? t("tickets.someone")}</span>
        <time dateTime={note.createdAt} title={new Date(note.createdAt).toLocaleString(locale)}>
          {timeAgo(note.createdAt, t, now, locale)}
        </time>
        {note.editedAt && (
          <span title={new Date(note.editedAt).toLocaleString(locale)}>
            {t("tickets.notes.edited")}
          </span>
        )}
        <span className="flex-1" />
        {note.mine && mode === "view" && (
          <>
            <button
              type="button"
              className="hover:text-ink min-h-11 px-2 sm:min-h-0 sm:px-0"
              onClick={() => setMode("edit")}
            >
              {t("common.edit")}
            </button>
            <button
              type="button"
              className="hover:text-urgent min-h-11 px-2 sm:min-h-0 sm:px-0"
              onClick={() => setMode("confirm")}
            >
              {t("common.delete")}
            </button>
          </>
        )}
      </div>

      {mode === "edit" ? (
        <div className="flex flex-col gap-2">
          <label htmlFor={`edit-${note.id}`} className="sr-only">
            {t("tickets.notes.editLabel")}
          </label>
          <textarea
            id={`edit-${note.id}`}
            autoFocus
            rows={3}
            value={text}
            maxLength={5_000}
            onChange={(e) => setText(e.target.value)}
            className={`${inputClass} h-auto py-2.5`}
          />
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setText(note.body);
                setMode("view");
              }}
            >
              {t("common.cancel")}
            </Button>
            <Button
              size="sm"
              variant="primary"
              disabled={busy || !text.trim()}
              onClick={() => void save()}
            >
              {t("common.save")}
            </Button>
          </div>
        </div>
      ) : (
        <NoteText text={note.body} />
      )}

      {mode === "confirm" && (
        <div role="alert" className="mt-2 flex items-center justify-between gap-2 text-sm">
          <span className="text-muted">{t("tickets.notes.confirm")}</span>
          <span className="flex gap-1">
            <Button size="sm" variant="ghost" onClick={() => setMode("view")}>
              {t("tickets.notes.keep")}
            </Button>
            <Button size="sm" variant="danger" disabled={busy} onClick={() => void remove()}>
              {t("common.delete")}
            </Button>
          </span>
        </div>
      )}
    </li>
  );
}
