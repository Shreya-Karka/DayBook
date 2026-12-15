"use client";

import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/cn";
import { fetcher } from "@/lib/http-client";
import { settingsKey, type UserSettingsDto } from "@/features/settings/settings.types";
import { NewTicketDialog } from "@/features/tickets/components/NewTicketDialog";
import { TicketPanelHost } from "@/features/tickets/components/TicketPanelHost";
import { useWorkspaceTickets } from "@/features/tickets/hooks/useWorkspaceTickets";
import { useOpenTicket } from "@/features/tickets/hooks/useOpenTicket";
import { useToast } from "@/components/ui/Toast";
import {
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  type TicketDto,
  type TicketStatus,
} from "@/features/tickets/ticket.types";
import {
  BOARD_SORTS,
  boardColumns,
  DEFAULT_VIEW,
  hiddenCount,
  neighbourStatus,
  togglePriority,
  type BoardView,
} from "../board";
import { BoardCard } from "./BoardCard";

const VIEW_STORAGE = "daybook.board.view";

/**
 * The board (DB-34): To do, Doing and Done as columns. Drag a card to
 * another column, or focus it and press the left or right arrow, to change
 * its status. It saves at once and the toast has Undo. The filter and sort
 * are kept on this device.
 */
export function BoardScreen({ workspaceId }: { workspaceId: string }) {
  const data = useWorkspaceTickets(workspaceId);
  const { tickets, error, isLoading, add, update } = data;
  const tr = useTranslations();
  const toast = useToast();
  const { data: settings } = useSWR<UserSettingsDto>(settingsKey, fetcher);
  const [view, setView] = useState<BoardView>(DEFAULT_VIEW);
  const [openId, setOpenId] = useOpenTicket(data);
  const [creating, setCreating] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState<TicketStatus | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [movingId, setMovingId] = useState<string | null>(null);
  const moving = movingId ? (tickets.find((t) => t.id === movingId) ?? null) : null;
  const focusAfterMove = useRef<string | null>(null);
  const cardRefs = useRef(new Map<string, HTMLButtonElement>());

  // The view is saved per device. Read it after the first render, so the
  // server's render and the browser's first render match.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(VIEW_STORAGE) ?? "null") as BoardView | null;
      if (saved && BOARD_SORTS.includes(saved.sort) && Array.isArray(saved.priorities)) {
        setView({
          sort: saved.sort,
          priorities: saved.priorities.filter((p) => TICKET_PRIORITIES.includes(p)),
        });
      }
    } catch {
      // A broken saved view just means the default one.
    }
  }, []);
  const changeView = (next: BoardView) => {
    setView(next);
    try {
      localStorage.setItem(VIEW_STORAGE, JSON.stringify(next));
    } catch {
      // Private mode: the view lasts until the page closes.
    }
  };

  const columns = useMemo(() => boardColumns(tickets, view), [tickets, view]);
  const hidden = hiddenCount(tickets, view);

  // After a keyboard move, keep focus on the card in its new column.
  useEffect(() => {
    const id = focusAfterMove.current;
    if (!id) return;
    focusAfterMove.current = null;
    cardRefs.current.get(id)?.focus();
  }, [columns]);

  function move(ticket: TicketDto, status: TicketStatus, how: "drag" | "keys") {
    if (ticket.status === status) return;
    if (how === "keys") focusAfterMove.current = ticket.id;
    setAnnouncement(tr("board.moved", { key: ticket.key, status: tr(`tickets.status.${status}`) }));
    void update(ticket, { status });
  }

  function onCardKey(e: React.KeyboardEvent, ticket: TicketDto) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const next = neighbourStatus(ticket.status, e.key === "ArrowLeft" ? -1 : 1);
    if (next) move(ticket, next, "keys");
    else
      setAnnouncement(
        tr("board.alreadyIn", { key: ticket.key, status: tr(`tickets.status.${ticket.status}`) }),
      );
  }

  function onDrop(e: React.DragEvent, status: TicketStatus) {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/plain") || dragId;
    setOverColumn(null);
    setDragId(null);
    const ticket = tickets.find((t) => t.id === id);
    if (ticket) move(ticket, status, "drag");
  }

  return (
    <section className="flex flex-col gap-5" aria-labelledby="board-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 id="board-title" className="font-display text-2xl font-bold tracking-tight">
          {tr("board.title")}
        </h1>
        <Button variant="primary" onClick={() => setCreating(true)}>
          <Icon name="plus" size={18} />
          {tr("tickets.list.new")}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div
          role="group"
          aria-label={tr("board.showUrgency")}
          className="flex flex-wrap items-center gap-1.5"
        >
          <span className="text-muted mr-1 text-sm">{tr("board.show")}</span>
          <Chip
            pressed={view.priorities.length === 0}
            onClick={() => changeView({ ...view, priorities: [] })}
          >
            {tr("board.all")}
          </Chip>
          {TICKET_PRIORITIES.map((p) => (
            <Chip
              key={p}
              pressed={view.priorities.includes(p)}
              onClick={() => changeView(togglePriority(view, p))}
            >
              {tr(`tickets.priority.${p}`)}
            </Chip>
          ))}
        </div>
        <div
          role="group"
          aria-label={tr("board.sortBy")}
          className="flex flex-wrap items-center gap-1.5"
        >
          <span className="text-muted mr-1 text-sm">{tr("board.sortLabel")}</span>
          {BOARD_SORTS.map((s) => (
            <Chip
              key={s}
              pressed={view.sort === s}
              onClick={() => changeView({ ...view, sort: s })}
            >
              {tr(`board.sort.${s}`)}
            </Chip>
          ))}
        </div>
        {hidden > 0 && (
          <p className="text-faint text-xs">{tr("board.hidden", { count: hidden })}</p>
        )}
      </div>

      <p className="text-faint -mt-2 text-xs sm:hidden">{tr("board.touchHint")}</p>
      <p id="board-help" className="sr-only">
        {tr("board.help")}
      </p>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {error ? (
        <div role="alert" className="bg-urgent-soft text-urgent rounded-2xl px-5 py-4 text-sm">
          {tr("board.failed")}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {TICKET_STATUSES.map((status) => (
            <div
              key={status}
              role="region"
              aria-label={tr("board.column", { status: tr(`tickets.status.${status}`) })}
              onDragOver={(e) => {
                if (!dragId) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                if (overColumn !== status) setOverColumn(status);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverColumn(null);
              }}
              onDrop={(e) => onDrop(e, status)}
              className={cn(
                "bg-surface-2/70 flex min-h-48 flex-col gap-2.5 rounded-3xl border-2 border-transparent p-3 transition",
                overColumn === status && "border-accent bg-accent/10",
              )}
            >
              <h2 className="text-ink flex items-center gap-2 px-1 py-1 text-sm font-semibold">
                <span aria-hidden className={cn("size-2.5 rounded-full", COLUMN_DOT[status])} />
                {tr(`tickets.status.${status}`)}
                <span className="bg-surface text-muted rounded-full px-2 py-0.5 text-xs">
                  {isLoading ? "…" : columns[status].length}
                </span>
              </h2>
              {isLoading ? (
                [0, 1].map((i) => (
                  <div key={i} className="bg-surface h-20 animate-pulse rounded-xl" />
                ))
              ) : columns[status].length === 0 ? (
                <p className="text-faint border-line rounded-xl border border-dashed px-3 py-6 text-center text-sm">
                  {dragId ? tr("board.dropHere") : tr("board.nothingHere")}
                </p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {columns[status].map((t) => (
                    <BoardCard
                      key={t.id}
                      ticket={t}
                      timeZone={settings?.timeZone ?? null}
                      selected={t.id === openId}
                      dragging={t.id === dragId}
                      buttonRef={(el) => {
                        if (el) cardRefs.current.set(t.id, el);
                        else cardRefs.current.delete(t.id);
                      }}
                      onOpen={() => setOpenId(t.id)}
                      onKeyDown={(e) => onCardKey(e, t)}
                      onMove={(s) => move(t, s, "drag")}
                      onLongPress={() => setMovingId(t.id)}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/plain", t.id);
                        e.dataTransfer.effectAllowed = "move";
                        setDragId(t.id);
                      }}
                      onDragEnd={() => {
                        setDragId(null);
                        setOverColumn(null);
                      }}
                    />
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}

      <NewTicketDialog
        workspaceId={workspaceId}
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(t) => {
          void add(t);
          toast({ message: tr("tickets.toast.added", { key: t.key }) });
        }}
      />
      <Dialog
        open={moving !== null}
        title={moving ? tr("board.moveKey", { key: moving.key }) : tr("board.moveTicket")}
        onClose={() => setMovingId(null)}
      >
        {moving && (
          <div className="flex flex-col gap-2">
            <p className="text-muted mb-1 text-sm">{moving.title}</p>
            {TICKET_STATUSES.map((s) => {
              const here = s === moving.status;
              return (
                <Button
                  key={s}
                  variant={here ? "secondary" : "primary"}
                  disabled={here}
                  aria-current={here ? "true" : undefined}
                  onClick={() => {
                    move(moving, s, "drag");
                    setMovingId(null);
                  }}
                  className="justify-start"
                >
                  <Icon name="move" size={16} />
                  {here
                    ? tr("board.hereNow", { status: tr(`tickets.status.${s}`) })
                    : tr("tickets.moveTo", { status: tr(`tickets.status.${s}`) })}
                </Button>
              );
            })}
            <Button
              variant="ghost"
              onClick={() => {
                setMovingId(null);
                setOpenId(moving.id);
              }}
              className="justify-start"
            >
              <Icon name="note" size={16} />
              {tr("board.openTicket")}
            </Button>
          </div>
        )}
      </Dialog>
      <TicketPanelHost data={data} openId={openId} onOpen={setOpenId} />
    </section>
  );
}

function Chip({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "h-11 rounded-full border px-3 sm:h-8 text-sm font-medium transition",
        pressed
          ? "border-brand bg-brand text-brand-ink"
          : "border-line bg-surface text-muted hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

/** Each column's colour: to do is sage, doing is lime, done is green (DB-224). */
const COLUMN_DOT: Record<TicketStatus, string> = {
  TODO: "bg-sage ring-1 ring-faint/40",
  IN_PROGRESS: "bg-accent",
  DONE: "bg-success",
};
