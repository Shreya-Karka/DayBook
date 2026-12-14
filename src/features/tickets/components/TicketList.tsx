"use client";

import { useCallback, useMemo, useState } from "react";
import useSWR from "swr";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { ApiError, fetcher } from "@/lib/http-client";
import { ticketApi, ticketKeys } from "../ticket.api";
import { groupByStatus } from "../ticket.format";
import { applyPatch, inversePatch } from "../ticket.optimistic";
import type { UpdateTicketInput } from "../ticket.schemas";
import { STATUS_LABEL, TICKET_STATUSES, type TicketDto } from "../ticket.types";
import { PlanDialog } from "@/features/scheduling/components/PlanDialog";
import { planApi } from "@/features/scheduling/scheduling.api";
import type { PlanItemsInput } from "@/features/scheduling/scheduling.schemas";
import type { PlanResultDto } from "@/features/scheduling/scheduling.types";
import { AttentionPanel } from "@/features/warnings/components/AttentionPanel";
import { NewTicketDialog } from "./NewTicketDialog";
import { QuickAdd } from "./QuickAdd";
import { TicketPanel } from "./TicketPanel";
import { TicketRow } from "./TicketRow";

const errorText = (err: unknown) =>
  err instanceof ApiError ? err.message : "That didn't save. Please try again.";

/**
 * The Tickets screen: every open ticket grouped by status, a "New ticket"
 * button and the side panel. Changes show at once and are sent in the
 * background; each one can be undone from the toast.
 */
export function TicketList({ workspaceId }: { workspaceId: string }) {
  const key = ticketKeys.active(workspaceId);
  const { data, error, isLoading, mutate } = useSWR<TicketDto[]>(key, fetcher);
  const toast = useToast();
  const [creating, setCreating] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const tickets = useMemo(() => data ?? [], [data]);
  const groups = useMemo(() => groupByStatus(tickets), [tickets]);
  const open = tickets.find((t) => t.id === openId) ?? null;
  const toDelete = tickets.find((t) => t.id === confirmId) ?? null;

  const replace = useCallback(
    (next: TicketDto) =>
      mutate((list = []) => list.map((t) => (t.id === next.id ? next : t)), { revalidate: false }),
    [mutate],
  );

  /** Puts changed tickets into the list in one go (a plan and its Undo). */
  const replaceMany = useCallback(
    (changed: TicketDto[]) => {
      const byId = new Map(changed.map((t) => [t.id, t]));
      return mutate((list = []) => list.map((t) => byId.get(t.id) ?? t), { revalidate: false });
    },
    [mutate],
  );

  const onPlanned = useCallback(
    (result: PlanResultDto, plan: PlanItemsInput) => {
      void replaceMany(result.tickets);
      const n = result.tickets.length;
      const skipped = result.skipped.length;
      toast({
        message:
          `Planned ${n} ${n === 1 ? "ticket" : "tickets"}` +
          (skipped
            ? `. ${skipped} changed meanwhile and ${skipped === 1 ? "was" : "were"} left alone.`
            : ""),
        action:
          n > 0
            ? {
                label: "Undo",
                onClick: async () => {
                  try {
                    const back = await planApi.undo(workspaceId, plan);
                    await replaceMany(back.tickets);
                    toast({ message: "Plan taken back" });
                  } catch (err) {
                    toast({ message: errorText(err), tone: "error" });
                  }
                },
              }
            : undefined,
      });
    },
    [replaceMany, toast, workspaceId],
  );

  const update = useCallback(
    async (before: TicketDto, patch: UpdateTicketInput, withUndo = true) => {
      await replace(applyPatch(before, patch));
      try {
        const saved = await ticketApi.update(before.id, patch);
        await replace(saved);
        if (withUndo) {
          toast({
            message: "Saved",
            action: {
              label: "Undo",
              onClick: () => void update(saved, inversePatch(before, patch), false),
            },
          });
        }
      } catch (err) {
        await replace(before);
        toast({ message: errorText(err), tone: "error" });
      }
    },
    [replace, toast],
  );

  async function remove(ticket: TicketDto) {
    setConfirmId(null);
    if (openId === ticket.id) setOpenId(null);
    await mutate((list = []) => list.filter((t) => t.id !== ticket.id), { revalidate: false });
    try {
      await ticketApi.remove(ticket.id);
      toast({
        message: `Deleted ${ticket.key}`,
        action: {
          label: "Undo",
          onClick: async () => {
            try {
              const back = await ticketApi.restore(ticket.id);
              await mutate((list = []) => [...list.filter((t) => t.id !== back.id), back], {
                revalidate: false,
              });
            } catch (err) {
              toast({ message: errorText(err), tone: "error" });
            }
          },
        },
      });
    } catch (err) {
      await mutate((list = []) => [...list, ticket], { revalidate: false });
      toast({ message: errorText(err), tone: "error" });
    }
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold tracking-tight">Tickets</h1>
        <div className="flex gap-2">
          <Button onClick={() => setPlanning(true)}>
            <Icon name="sparkle" size={18} />
            Plan it for me
          </Button>
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Icon name="plus" size={18} />
            New ticket
          </Button>
        </div>
      </div>

      <QuickAdd
        workspaceId={workspaceId}
        onCreated={(t) => {
          void mutate((list = []) => [t, ...list], { revalidate: false });
          toast({
            message: `Added ${t.key}`,
            action: { label: "Open", onClick: () => setOpenId(t.id) },
          });
        }}
        onError={(message) => toast({ message, tone: "error" })}
      />

      {!error && !isLoading && <AttentionPanel tickets={tickets} onOpen={setOpenId} />}

      {error ? (
        <div role="alert" className="bg-urgent-soft text-urgent rounded-2xl px-5 py-4 text-sm">
          Tickets didn&apos;t load. Check your connection and refresh the page.
        </div>
      ) : isLoading ? (
        <div className="flex flex-col gap-2" aria-busy="true" aria-label="Loading tickets">
          {[0, 1, 2].map((i) => (
            <div key={i} className="bg-surface-2 h-12 animate-pulse rounded-xl" />
          ))}
        </div>
      ) : tickets.length === 0 ? (
        <EmptyState onAdd={() => setCreating(true)} />
      ) : (
        TICKET_STATUSES.map((status) => (
          <div key={status} className="flex flex-col gap-2">
            <h2 className="text-muted flex items-center gap-2 text-sm font-semibold">
              {STATUS_LABEL[status]}
              <span className="bg-surface-2 rounded-full px-2 py-0.5 text-xs">
                {groups[status].length}
              </span>
            </h2>
            {groups[status].length === 0 ? (
              <p className="text-faint px-3 py-2 text-sm">Nothing here.</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {groups[status].map((t) => (
                  <TicketRow
                    key={t.id}
                    ticket={t}
                    selected={t.id === openId}
                    onOpen={() => setOpenId(t.id)}
                    onStatus={(s) => void update(t, { status: s })}
                  />
                ))}
              </ul>
            )}
          </div>
        ))
      )}

      <NewTicketDialog
        workspaceId={workspaceId}
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(t) => {
          void mutate((list = []) => [t, ...list], { revalidate: false });
          toast({ message: `Added ${t.key}` });
        }}
      />

      <PlanDialog
        workspaceId={workspaceId}
        open={planning}
        onClose={() => setPlanning(false)}
        onPlanned={onPlanned}
      />

      <TicketPanel
        ticket={open}
        onClose={() => setOpenId(null)}
        onChange={(patch) => open && void update(open, patch)}
        onDelete={() => open && setConfirmId(open.id)}
        onNotesChanged={() => void mutate()}
        onOpen={setOpenId}
        onFollowUpCreated={(f) => {
          // Add the new ticket and refresh the parent's follow-up count.
          void mutate((list = []) => [f, ...list], { revalidate: true });
        }}
      />

      <Dialog
        open={Boolean(toDelete)}
        title="Delete this ticket?"
        onClose={() => setConfirmId(null)}
      >
        <p className="text-muted mb-6 text-[15px]">
          {toDelete
            ? `${toDelete.key} “${toDelete.title}” will be removed. You can undo this for a few seconds.`
            : ""}
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmId(null)}>
            Keep it
          </Button>
          <Button variant="danger" onClick={() => toDelete && void remove(toDelete)}>
            Delete
          </Button>
        </div>
      </Dialog>
    </section>
  );
}

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="border-line bg-surface flex flex-col items-center gap-3 rounded-2xl border border-dashed px-6 py-16 text-center">
      <span className="bg-surface-2 text-muted grid size-12 place-items-center rounded-2xl">
        <Icon name="board" size={22} />
      </span>
      <p className="font-semibold">No tickets yet</p>
      <p className="text-muted max-w-sm text-sm">
        Add your first piece of work. You can set its urgency and due date.
      </p>
      <Button variant="primary" onClick={onAdd}>
        <Icon name="plus" size={18} />
        New ticket
      </Button>
    </div>
  );
}
