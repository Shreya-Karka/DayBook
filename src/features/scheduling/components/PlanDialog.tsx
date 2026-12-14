"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Icon } from "@/components/ui/Icon";
import { ApiError } from "@/lib/http-client";
import { formatDuration } from "@/lib/dates";
import { PriorityDot } from "@/features/tickets/components/PriorityPill";
import { planApi } from "../scheduling.api";
import { formatDayWord, formatTimeRange, groupByDay } from "../scheduling.format";
import type { PlanItemsInput } from "../scheduling.schemas";
import type { PlanPreviewDto, PlanResultDto } from "../scheduling.types";

const WHY_NOT = {
  too_long: "Longer than any stretch of your workday",
  no_free_time: "No free time in the next 7 days",
} as const;

/**
 * "Plan it for me" (DB-31). Opens with a preview of where each unplanned
 * ticket would go this week. Nothing changes until "Plan" is pressed, and
 * the caller offers one Undo for the whole plan.
 */
export function PlanDialog({
  workspaceId,
  open,
  onClose,
  onPlanned,
}: {
  workspaceId: string;
  open: boolean;
  onClose: () => void;
  onPlanned: (result: PlanResultDto, plan: PlanItemsInput) => void;
}) {
  const [preview, setPreview] = useState<PlanPreviewDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    let live = true;
    setPreview(null);
    setError(null);
    planApi
      .preview(workspaceId)
      .then((p) => live && setPreview(p))
      .catch(() => live && setError("The plan didn't load. Please try again."));
    return () => {
      live = false;
    };
  }, [open, workspaceId]);

  async function accept() {
    if (!preview || preview.placed.length === 0) return;
    const plan: PlanItemsInput = {
      items: preview.placed.map((p) => ({ ticketId: p.ticketId, scheduledStart: p.start })),
    };
    setSaving(true);
    setError(null);
    try {
      const result = await planApi.apply(workspaceId, plan);
      onPlanned(result, plan);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "The plan didn't save. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const now = new Date();
  const count = preview?.placed.length ?? 0;

  return (
    <Dialog open={open} title="Plan it for me" onClose={onClose}>
      <div className="flex flex-col gap-5">
        {error && (
          <p role="alert" className="bg-urgent-soft text-urgent rounded-xl px-3 py-2 text-sm">
            {error}
          </p>
        )}

        {!preview && !error && (
          <div className="flex flex-col gap-2" aria-busy="true" aria-label="Making a plan">
            <div className="bg-surface-2 h-14 animate-pulse rounded-xl" />
            <div className="bg-surface-2 h-14 animate-pulse rounded-xl" />
          </div>
        )}

        {preview && count === 0 && preview.unplaced.length === 0 && (
          <p className="text-muted text-sm">
            Everything open already has a time. Add a ticket without a time and try again.
          </p>
        )}

        {preview && count > 0 && (
          <>
            <p className="text-muted text-sm">
              Here&apos;s where your unplanned work fits this week, most urgent first. Nothing
              changes until you press Plan.
            </p>
            <div className="flex max-h-[50vh] flex-col gap-4 overflow-y-auto pr-1">
              {groupByDay(preview.placed).map((g) => (
                <section key={g.day} aria-label={g.day}>
                  <h3 className="text-faint mb-1.5 text-xs font-semibold tracking-wide uppercase">
                    {formatDayWord(g.day, g.items[0]!.start, preview.timeZone, now)}
                  </h3>
                  <ul className="flex flex-col gap-1.5">
                    {g.items.map((p) => (
                      <li
                        key={p.ticketId}
                        className="border-line flex items-center gap-3 rounded-xl border px-3 py-2"
                      >
                        <PriorityDot priority={p.priority} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{p.title}</p>
                          <p className="text-faint text-xs">
                            <span className="font-mono">{p.key}</span> ·{" "}
                            {formatTimeRange(p, preview.timeZone)} ·{" "}
                            {formatDuration(
                              (new Date(p.end).getTime() - new Date(p.start).getTime()) / 60_000,
                            )}
                            {p.afterDue && (
                              <span className="text-urgent"> · after its due date</span>
                            )}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </>
        )}

        {preview && preview.unplaced.length > 0 && (
          <section aria-label="Didn't fit">
            <h3 className="text-faint mb-1.5 text-xs font-semibold tracking-wide uppercase">
              Didn&apos;t fit
            </h3>
            <ul className="flex flex-col gap-1.5">
              {preview.unplaced.map((u) => (
                <li key={u.ticketId} className="bg-surface-2 rounded-xl px-3 py-2 text-sm">
                  <span className="font-medium">{u.title}</span>{" "}
                  <span className="text-faint font-mono text-xs">{u.key}</span>
                  <p className="text-muted text-xs">{WHY_NOT[u.reason]}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {preview && preview.calendar !== "connected" && count > 0 && (
          <p className="text-faint text-xs">
            Meetings aren&apos;t included until your calendar is connected.
          </p>
        )}

        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={accept} disabled={saving || count === 0}>
            <Icon name="sparkle" size={18} />
            {saving ? "Planning…" : count === 1 ? "Plan 1 ticket" : `Plan ${count} tickets`}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
