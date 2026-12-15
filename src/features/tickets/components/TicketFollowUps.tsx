"use client";

import { useState } from "react";
import useSWR from "swr";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { ApiError, fetcher } from "@/lib/http-client";
import { ticketApi, ticketKeys } from "../ticket.api";
import { STATUS_DOT } from "../ticket.format";
import { STATUS_LABEL, type TicketDetailDto, type TicketDto } from "../ticket.types";
import { DueChip } from "./DueChip";
import { DueDateInput, inputClass } from "./TicketFields";

/**
 * Links between work: the ticket this one follows up (if any), its own
 * follow-ups, and a small form to add one. A new follow-up copies the
 * urgency and can have its own due date.
 */
export function TicketFollowUps({
  ticket,
  onOpen,
  onCreated,
}: {
  ticket: TicketDto;
  onOpen: (ticketId: string) => void;
  onCreated: (followUp: TicketDto) => void;
}) {
  const { data, mutate } = useSWR<TicketDetailDto>(ticketKeys.detail(ticket.id), fetcher);
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    setSaving(true);
    try {
      const created = await ticketApi.addFollowUp(ticket.id, { title: clean, dueDate });
      await mutate((d) => (d ? { ...d, followUps: [...d.followUps, created] } : d), {
        revalidate: false,
      });
      onCreated(created);
      setTitle("");
      setDueDate(null);
      setAdding(false);
      toast({ message: `Added follow-up ${created.key}` });
    } catch (err) {
      toast({
        message: err instanceof ApiError ? err.message : "That didn't save. Please try again.",
        tone: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {data?.parent && (
        <button
          type="button"
          onClick={() => onOpen(data.parent!.id)}
          className="bg-surface-2 hover:bg-surface-3 flex min-h-11 items-center gap-2 rounded-xl px-3 py-2 text-left text-sm"
        >
          <Icon name="branch" size={15} className="text-muted shrink-0" />
          <span className="text-muted shrink-0">Follow-up of</span>
          <span className="text-faint shrink-0 font-mono text-xs">{data.parent.key}</span>
          <span className="truncate font-medium">{data.parent.title}</span>
        </button>
      )}

      {data && data.followUps.length > 0 && (
        <ul className="flex flex-col gap-1">
          {data.followUps.map((f) => (
            <li key={f.id}>
              <button
                type="button"
                onClick={() => onOpen(f.id)}
                className="hover:bg-surface-2 flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm"
              >
                <span
                  className={cn("size-3.5 shrink-0 rounded-full", STATUS_DOT[f.status])}
                  aria-label={STATUS_LABEL[f.status]}
                  role="img"
                />
                <span className="text-faint shrink-0 font-mono text-xs">{f.key}</span>
                <span
                  className={cn(
                    "min-w-0 flex-1 truncate",
                    f.status === "DONE" && "text-muted line-through",
                  )}
                >
                  {f.title}
                </span>
                <DueChip ticket={f} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {data && !data.parent && data.followUps.length === 0 && !adding && (
        <p className="text-faint text-sm">No linked work.</p>
      )}

      {adding ? (
        <form onSubmit={add} className="border-line flex flex-col gap-2 rounded-xl border p-3">
          <label htmlFor={`fu-title-${ticket.id}`} className="sr-only">
            Follow-up title
          </label>
          <input
            id={`fu-title-${ticket.id}`}
            autoFocus
            className={inputClass}
            placeholder="What comes next?"
            value={title}
            maxLength={200}
            onChange={(e) => setTitle(e.target.value)}
          />
          <label htmlFor={`fu-due-${ticket.id}`} className="text-muted text-xs">
            Due date (optional)
          </label>
          <DueDateInput id={`fu-due-${ticket.id}`} value={dueDate} onChange={setDueDate} />
          <p className="text-faint text-xs">It gets the same urgency as {ticket.key}.</p>
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>
              Cancel
            </Button>
            <Button size="sm" type="submit" variant="primary" disabled={saving || !title.trim()}>
              {saving ? "Adding…" : "Add follow-up"}
            </Button>
          </div>
        </form>
      ) : (
        <Button size="sm" variant="ghost" className="self-start" onClick={() => setAdding(true)}>
          <Icon name="plus" size={16} />
          Add follow-up
        </Button>
      )}
    </div>
  );
}
