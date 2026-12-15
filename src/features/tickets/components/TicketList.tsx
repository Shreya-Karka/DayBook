"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { groupByStatus } from "../ticket.format";
import { STATUS_LABEL, TICKET_STATUSES } from "../ticket.types";
import { PlanDialog } from "@/features/scheduling/components/PlanDialog";
import { AttentionPanel } from "@/features/warnings/components/AttentionPanel";
import { useWorkspaceTickets } from "../hooks/useWorkspaceTickets";
import { useOpenTicket } from "../hooks/useOpenTicket";
import { NewTicketDialog } from "./NewTicketDialog";
import { QuickAdd } from "./QuickAdd";
import { TicketPanelHost } from "./TicketPanelHost";
import { TicketRow } from "./TicketRow";

/**
 * The Tickets screen: every open ticket grouped by status, a "New ticket"
 * button and the side panel. Changes show at once and are sent in the
 * background; each one can be undone from the toast.
 */
export function TicketList({ workspaceId }: { workspaceId: string }) {
  const data = useWorkspaceTickets(workspaceId);
  const { tickets, error, isLoading, add, update, onPlanned } = data;
  const toast = useToast();
  const [creating, setCreating] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [openId, setOpenId] = useOpenTicket(data);

  const groups = useMemo(() => groupByStatus(tickets), [tickets]);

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
          void add(t);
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
          void add(t);
          toast({ message: `Added ${t.key}` });
        }}
      />

      <PlanDialog
        workspaceId={workspaceId}
        open={planning}
        onClose={() => setPlanning(false)}
        onPlanned={onPlanned}
      />

      <TicketPanelHost data={data} openId={openId} onOpen={setOpenId} />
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
