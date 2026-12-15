"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import type { WorkspaceTickets } from "../hooks/useWorkspaceTickets";
import { TicketPanel } from "./TicketPanel";

/**
 * The ticket side panel and its "Delete this ticket?" question, for any
 * screen that lists tickets. The screen keeps which ticket is open.
 */
export function TicketPanelHost({
  data,
  openId,
  onOpen,
}: {
  data: WorkspaceTickets;
  openId: string | null;
  onOpen: (ticketId: string | null) => void;
}) {
  const { tickets, update, remove, add, mutate } = data;
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const open = tickets.find((t) => t.id === openId) ?? null;
  const toDelete = tickets.find((t) => t.id === confirmId) ?? null;

  return (
    <>
      <TicketPanel
        ticket={open}
        onClose={() => onOpen(null)}
        onChange={(patch) => open && void update(open, patch)}
        onDelete={() => open && setConfirmId(open.id)}
        onNotesChanged={() => void mutate()}
        onOpen={onOpen}
        // Add the new ticket and refresh the parent's follow-up count.
        onFollowUpCreated={(f) => void add(f, true)}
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
          <Button
            variant="danger"
            onClick={() => {
              if (!toDelete) return;
              setConfirmId(null);
              if (openId === toDelete.id) onOpen(null);
              void remove(toDelete);
            }}
          >
            Delete
          </Button>
        </div>
      </Dialog>
    </>
  );
}
