"use client";

import { useCallback, useMemo } from "react";
import { useTranslations } from "next-intl";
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
import type { T } from "@/i18n/translate";

/** The server's words for a failed change, or a general "didn't save" in the person's language. */
export const errorText = (err: unknown, t: T) =>
  err instanceof ApiError && err.message ? err.message : t("errors.didntSave");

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
  const t = useTranslations();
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
        message: skipped
          ? t("tickets.toast.plannedSkipped", { count: n, skipped })
          : t("tickets.toast.planned", { count: n }),
        action:
          n > 0
            ? {
                label: t("common.undo"),
                onClick: async () => {
                  try {
                    const back = await planApi.undo(workspaceId, plan);
                    await replaceMany(back.tickets);
                    toast({ message: t("tickets.toast.planUndone") });
                  } catch (err) {
                    toast({ message: errorText(err, t), tone: "error" });
                  }
                },
              }
            : undefined,
      });
    },
    [replaceMany, toast, workspaceId, t],
  );

  const update = useCallback(
    async (before: TicketDto, patch: UpdateTicketInput, withUndo = true) => {
      await replace(applyPatch(before, patch));
      try {
        const saved = await ticketApi.update(before.id, patch);
        await replace(saved);
        // Finishing a repeating ticket adds its next copy on the server (DB-199).
        const madeCopy =
          Boolean(before.repeat) && before.status !== "DONE" && saved.status === "DONE";
        if (madeCopy) void mutate();
        // Done with steps left on the checklist is allowed, but worth a word (DB-200).
        const open = saved.checklistTotal - saved.checklistDone;
        const openNote =
          before.status !== "DONE" && saved.status === "DONE" && open > 0
            ? ` ${t("checklist.openOnDone", { count: open })}`
            : "";
        if (withUndo) {
          toast({
            message: (madeCopy ? t("tickets.repeat.nextAdded") : t("common.saved")) + openNote,
            action: {
              label: t("common.undo"),
              onClick: () => void update(saved, inversePatch(before, patch), false),
            },
          });
        }
      } catch (err) {
        await replace(before);
        toast({ message: errorText(err, t), tone: "error" });
      }
    },
    [replace, mutate, toast, t],
  );

  const remove = useCallback(
    async (ticket: TicketDto) => {
      await mutate((list = []) => list.filter((t) => t.id !== ticket.id), { revalidate: false });
      try {
        await ticketApi.remove(ticket.id);
        toast({
          message: t("tickets.toast.deleted", { key: ticket.key }),
          action: {
            label: t("common.undo"),
            onClick: async () => {
              try {
                const back = await ticketApi.restore(ticket.id);
                await add(back);
              } catch (err) {
                toast({ message: errorText(err, t), tone: "error" });
              }
            },
          },
        });
      } catch (err) {
        await mutate((list = []) => [...list, ticket], { revalidate: false });
        toast({ message: errorText(err, t), tone: "error" });
      }
    },
    [add, mutate, toast, t],
  );

  return { tickets, error, isLoading, mutate, add, update, remove, onPlanned };
}

export type WorkspaceTickets = ReturnType<typeof useWorkspaceTickets>;
