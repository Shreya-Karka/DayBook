"use client";

import { useCallback, useMemo } from "react";
import useSWR from "swr";
import { useToast } from "@/components/ui/Toast";
import { ApiError, fetcher } from "@/lib/http-client";
import { planApi } from "@/features/scheduling/scheduling.api";
import type { PlanItemsInput } from "@/features/scheduling/scheduling.schemas";
import type { PlanResultDto } from "@/features/scheduling/scheduling.types";
import { ticketApi, ticketKeys } from "../ticket.api";
import { applyPatch, inversePatch } from "../ticket.optimistic";
import type { UpdateTicketInput } from "../ticket.schemas";
import type { TicketDto } from "../ticket.types";

export const errorText = (err: unknown) =>
  err instanceof ApiError ? err.message : "That didn't save. Please try again.";

/**
 * A workspace's open tickets and the changes you can make to them, shared
 * by the Tickets and Today screens. Both read the same cache, so a change on
 * one shows on the other. Changes show at once and are sent in the
 * background; each one can be undone from the toast.
 */
export function useWorkspaceTickets(workspaceId: string) {
  const key = ticketKeys.active(workspaceId);
  const { data, error, isLoading, mutate } = useSWR<TicketDto[]>(key, fetcher);
  const toast = useToast();
  const tickets = useMemo(() => data ?? [], [data]);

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

  /** Adds a ticket made by quick add, the dialog or a follow-up. */
  const add = useCallback(
    (t: TicketDto, revalidate = false) =>
      mutate((list = []) => [t, ...list.filter((x) => x.id !== t.id)], { revalidate }),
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

  const remove = useCallback(
    async (ticket: TicketDto) => {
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
                await add(back);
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
    },
    [add, mutate, toast],
  );

  return { tickets, error, isLoading, mutate, add, update, remove, onPlanned };
}

export type WorkspaceTickets = ReturnType<typeof useWorkspaceTickets>;
