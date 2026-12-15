"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { Button, IconButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { fetcher } from "@/lib/http-client";
import { errorText } from "@/features/tickets/hooks/useWorkspaceTickets";
import { ticketKeys } from "@/features/tickets/ticket.api";
import type { TicketDto } from "@/features/tickets/ticket.types";
import { inputClass } from "@/features/tickets/components/TicketFields";
import { checklistApi, checklistKeys } from "../checklist.api";
import { move, progress } from "../checklist.rules";
import { MAX_CHECKLIST_ITEMS, MAX_ITEM_LENGTH, type ChecklistItemDto } from "../checklist.types";

/**
 * The small steps inside one ticket (DB-200). Ticking is instant and saved
 * in the background; a delete can be undone from the toast. Items move with
 * Up and Down buttons, so the order can be changed from the keyboard and on
 * a phone, not only by dragging.
 */
export function TicketChecklist({
  ticket,
  onChanged,
  onFollowUpCreated,
}: {
  ticket: TicketDto;
  /** Called after any change, so lists can refresh their "2/5" count. */
  onChanged: () => void;
  onFollowUpCreated: (followUp: TicketDto) => void;
}) {
  const t = useTranslations();
  const toast = useToast();
  const { mutate: mutateKey } = useSWRConfig();
  const key = checklistKeys.list(ticket.id);
  const { data: items = [], mutate } = useSWR<ChecklistItemDto[]>(key, fetcher);
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editText, setEditText] = useState("");

  const { done, total } = progress(items);
  const full = total >= MAX_CHECKLIST_ITEMS;

  /** Shows the change at once, saves it, and puts the list back if saving fails. */
  async function save(next: ChecklistItemDto[], call: () => Promise<unknown>) {
    const before = items;
    await mutate(next, { revalidate: false });
    try {
      await call();
      onChanged();
    } catch (err) {
      await mutate(before, { revalidate: false });
      toast({ message: errorText(err, t), tone: "error" });
    }
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || full) return;
    setDraft("");
    try {
      const item = await checklistApi.add(ticket.id, { text });
      await mutate((list = []) => [...list, item], { revalidate: false });
      onChanged();
    } catch (err) {
      setDraft(text);
      toast({ message: errorText(err, t), tone: "error" });
    }
  }

  function toggle(item: ChecklistItemDto) {
    void save(
      items.map((i) => (i.id === item.id ? { ...i, done: !i.done } : i)),
      () => checklistApi.update(item.id, { done: !item.done }),
    );
  }

  function rename(item: ChecklistItemDto) {
    const text = editText.trim();
    setEditing(null);
    if (!text || text === item.text) return;
    void save(
      items.map((i) => (i.id === item.id ? { ...i, text } : i)),
      () => checklistApi.update(item.id, { text }),
    );
  }

  function shift(index: number, by: -1 | 1) {
    const next = move(items, index, index + by).map((i, position) => ({ ...i, position }));
    void save(next, () =>
      checklistApi.reorder(
        ticket.id,
        next.map((i) => i.id),
      ),
    );
  }

  async function remove(item: ChecklistItemDto, index: number) {
    await save(
      items.filter((i) => i.id !== item.id),
      () => checklistApi.remove(item.id),
    );
    toast({
      message: t("checklist.removed"),
      action: {
        label: t("common.undo"),
        onClick: async () => {
          try {
            await checklistApi.add(ticket.id, {
              text: item.text,
              done: item.done,
              position: index,
            });
            await mutate();
            onChanged();
          } catch (err) {
            toast({ message: errorText(err, t), tone: "error" });
          }
        },
      },
    });
  }

  async function toFollowUp(item: ChecklistItemDto) {
    try {
      const created = await checklistApi.toFollowUp(item.id);
      await mutate((list = []) => list.filter((i) => i.id !== item.id), { revalidate: false });
      void mutateKey(ticketKeys.detail(ticket.id));
      onFollowUpCreated(created);
      onChanged();
      toast({ message: t("checklist.followUpMade", { key: created.key }) });
    } catch (err) {
      toast({ message: errorText(err, t), tone: "error" });
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {total > 0 && (
        <div className="flex items-center gap-3">
          <div
            className="bg-surface-3 h-1.5 flex-1 overflow-hidden rounded-full"
            role="progressbar"
            aria-label={t("checklist.progressLabel")}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={done}
            aria-valuetext={t("checklist.progress", { done, total })}
          >
            <div
              className="bg-accent h-full rounded-full transition-[width]"
              style={{ width: `${(done / total) * 100}%` }}
            />
          </div>
          <span className="text-muted text-xs tabular-nums" aria-hidden>
            {done}/{total}
          </span>
        </div>
      )}

      {total > 0 && (
        <ul className="flex flex-col gap-0.5">
          {items.map((item, index) => {
            const boxId = `check-${item.id}`;
            return (
              <li
                key={item.id}
                className="group hover:bg-surface-2 flex min-h-11 flex-wrap items-center gap-x-2 rounded-xl px-2 sm:flex-nowrap"
              >
                <input
                  id={boxId}
                  type="checkbox"
                  checked={item.done}
                  onChange={() => toggle(item)}
                  className="accent-accent size-4 shrink-0"
                />
                {editing === item.id ? (
                  <input
                    autoFocus
                    aria-label={t("checklist.editLabel")}
                    className={cn(inputClass, "h-9 flex-1")}
                    value={editText}
                    maxLength={MAX_ITEM_LENGTH}
                    onChange={(e) => setEditText(e.target.value)}
                    onBlur={() => rename(item)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") rename(item);
                      if (e.key === "Escape") setEditing(null);
                    }}
                  />
                ) : (
                  <label
                    htmlFor={boxId}
                    onDoubleClick={() => {
                      setEditing(item.id);
                      setEditText(item.text);
                    }}
                    className={cn(
                      "min-w-0 flex-1 cursor-pointer py-2 text-sm break-words",
                      item.done && "text-muted line-through",
                    )}
                  >
                    {item.text}
                  </label>
                )}
                <div className="flex w-full shrink-0 items-center justify-end sm:w-auto sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                  <IconButton
                    aria-label={t("checklist.rename", { text: item.text })}
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setEditing(item.id);
                      setEditText(item.text);
                    }}
                  >
                    <Icon name="edit" size={14} />
                  </IconButton>
                  <IconButton
                    aria-label={t("checklist.moveUp", { text: item.text })}
                    size="sm"
                    variant="ghost"
                    disabled={index === 0}
                    onClick={() => shift(index, -1)}
                  >
                    <Icon name="chevronUp" size={14} />
                  </IconButton>
                  <IconButton
                    aria-label={t("checklist.moveDown", { text: item.text })}
                    size="sm"
                    variant="ghost"
                    disabled={index === items.length - 1}
                    onClick={() => shift(index, 1)}
                  >
                    <Icon name="chevronDown" size={14} />
                  </IconButton>
                  {!item.done && (
                    <IconButton
                      aria-label={t("checklist.toFollowUp", { text: item.text })}
                      size="sm"
                      variant="ghost"
                      onClick={() => void toFollowUp(item)}
                    >
                      <Icon name="branch" size={14} />
                    </IconButton>
                  )}
                  <IconButton
                    aria-label={t("checklist.remove", { text: item.text })}
                    size="sm"
                    variant="ghost"
                    onClick={() => void remove(item, index)}
                  >
                    <Icon name="trash" size={14} />
                  </IconButton>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {full ? (
        <p className="text-faint text-xs">{t("checklist.full", { max: MAX_CHECKLIST_ITEMS })}</p>
      ) : (
        <form onSubmit={add} className="flex items-center gap-2">
          <label htmlFor={`check-new-${ticket.id}`} className="sr-only">
            {t("checklist.addLabel")}
          </label>
          <input
            id={`check-new-${ticket.id}`}
            className={cn(inputClass, "flex-1")}
            placeholder={t("checklist.placeholder")}
            value={draft}
            maxLength={MAX_ITEM_LENGTH}
            onChange={(e) => setDraft(e.target.value)}
          />
          <Button size="sm" type="submit" variant="ghost" disabled={!draft.trim()}>
            <Icon name="plus" size={16} />
            {t("checklist.add")}
          </Button>
        </form>
      )}
    </div>
  );
}

/** "3/5" for lists and board cards; screen readers hear "3 of 5 checklist items done". */
export function ChecklistBadge({ ticket, className }: { ticket: TicketDto; className?: string }) {
  const t = useTranslations();
  if (ticket.checklistTotal === 0) return null;
  const complete = ticket.checklistDone === ticket.checklistTotal;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs tabular-nums",
        complete ? "text-muted" : "text-faint",
        className,
      )}
    >
      <Icon name="checklist" size={13} />
      <span aria-hidden>
        {ticket.checklistDone}/{ticket.checklistTotal}
      </span>
      <span className="sr-only">
        {t("checklist.progress", { done: ticket.checklistDone, total: ticket.checklistTotal })}
      </span>
    </span>
  );
}
