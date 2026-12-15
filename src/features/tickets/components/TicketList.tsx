"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { groupByStatus } from "../ticket.format";
import { TICKET_STATUSES } from "../ticket.types";
import { PlanDialog } from "@/features/scheduling/components/PlanDialog";
import { AttentionPanel } from "@/features/warnings/components/AttentionPanel";
import { useWorkspaceTickets } from "../hooks/useWorkspaceTickets";
import { useOpenTicket } from "../hooks/useOpenTicket";
import { NewTicketDialog } from "./NewTicketDialog";
import { QuickAdd } from "./QuickAdd";
import { TicketPanelHost } from "./TicketPanelHost";
import { TicketRow } from "./TicketRow";
import { useTranslations } from "next-intl";

/**
 * The Tickets screen: every open ticket grouped by status, a "New ticket"
 * button and the side panel. Changes show at once and are sent in the
 * background; each one can be undone from the toast.
 */
export function TicketList({ workspaceId }: { workspaceId: string }) {
  const data = useWorkspaceTickets(workspaceId);
  const { tickets, error, isLoading, add, update, onPlanned } = data;
  const toast = useToast();
  const t = useTranslations();
  const [creating, setCreating] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [openId, setOpenId] = useOpenTicket(data);

  const groups = useMemo(() => groupByStatus(tickets), [tickets]);

  return (
    <section className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold tracking-tight">
          {t("tickets.list.title")}
        </h1>
        <div className="flex gap-2">
          <Button onClick={() => setPlanning(true)}>
            <Icon name="sparkle" size={18} />
            {t("tickets.list.plan")}
          </Button>
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Icon name="plus" size={18} />
            {t("tickets.list.new")}
          </Button>
        </div>
      </div>

      <QuickAdd
        workspaceId={workspaceId}
        onCreated={(ticket) => {
          void add(ticket);
          toast({
            message: t("tickets.toast.added", { key: ticket.key }),
            action: { label: t("common.open"), onClick: () => setOpenId(ticket.id) },
          });
        }}
        onError={(message) => toast({ message, tone: "error" })}
      />

      {!error && !isLoading && <AttentionPanel tickets={tickets} onOpen={setOpenId} />}

      {error ? (
        <div role="alert" className="bg-urgent-soft text-urgent rounded-2xl px-5 py-4 text-sm">
          {t("tickets.list.failed")}
        </div>
      ) : isLoading ? (
        <div
          className="flex flex-col gap-2"
          aria-busy="true"
          aria-label={t("tickets.list.loading")}
        >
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
              {t(`tickets.status.${status}`)}
              <span className="bg-surface-2 rounded-full px-2 py-0.5 text-xs">
                {groups[status].length}
              </span>
            </h2>
            {groups[status].length === 0 ? (
              <p className="text-faint px-3 py-2 text-sm">{t("tickets.list.nothing")}</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {groups[status].map((ticket) => (
                  <TicketRow
                    key={ticket.id}
                    ticket={ticket}
                    selected={ticket.id === openId}
                    onOpen={() => setOpenId(ticket.id)}
                    onStatus={(s) => void update(ticket, { status: s })}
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
        onCreated={(ticket) => {
          void add(ticket);
          toast({ message: t("tickets.toast.added", { key: ticket.key }) });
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
  const t = useTranslations("tickets.list");
  return (
    <div className="border-line bg-surface flex flex-col items-center gap-3 rounded-2xl border border-dashed px-6 py-16 text-center">
      <span className="bg-surface-2 text-muted grid size-12 place-items-center rounded-2xl">
        <Icon name="board" size={22} />
      </span>
      <p className="font-semibold">{t("emptyTitle")}</p>
      <p className="text-muted max-w-sm text-sm">{t("emptyText")}</p>
      <Button variant="primary" onClick={onAdd}>
        <Icon name="plus" size={18} />
        {t("new")}
      </Button>
    </div>
  );
}
