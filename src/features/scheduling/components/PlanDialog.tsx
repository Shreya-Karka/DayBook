"use client";

import { useTranslations } from "next-intl";
import { useFormats } from "@/features/settings/hooks/useFormats";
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
  missed = false,
}: {
  workspaceId: string;
  /** Also plan again work missed on an earlier day (the weekly review, DB-201). */
  missed?: boolean;
  open: boolean;
  onClose: () => void;
  onPlanned: (result: PlanResultDto, plan: PlanItemsInput) => void;
}) {
  const t = useTranslations();
  const { locale } = useFormats();
  const [preview, setPreview] = useState<PlanPreviewDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    let live = true;
    setPreview(null);
    setError(null);
    planApi
      .preview(workspaceId, missed)
      .then((p) => live && setPreview(p))
      .catch(() => live && setError(t("scheduling.plan.loadFailed")));
    return () => {
      live = false;
    };
  }, [open, workspaceId, missed, t]);

  async function accept() {
    if (!preview || preview.placed.length === 0) return;
    const plan: PlanItemsInput = {
      items: preview.placed.map((p) => ({
        ticketId: p.ticketId,
        scheduledStart: p.start,
        ...(p.from ? { from: p.from } : {}),
      })),
    };
    setSaving(true);
    setError(null);
    try {
      const result = await planApi.apply(workspaceId, plan);
      onPlanned(result, plan);
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError && err.message ? err.message : t("scheduling.plan.saveFailed"),
      );
    } finally {
      setSaving(false);
    }
  }

  const now = new Date();
  const count = preview?.placed.length ?? 0;

  return (
    <Dialog open={open} title={t("scheduling.plan.title")} onClose={onClose}>
      <div className="flex flex-col gap-5">
        {error && (
          <p role="alert" className="bg-urgent-soft text-urgent rounded-xl px-3 py-2 text-sm">
            {error}
          </p>
        )}

        {!preview && !error && (
          <div
            className="flex flex-col gap-2"
            aria-busy="true"
            aria-label={t("scheduling.plan.making")}
          >
            <div className="bg-surface-2 h-14 animate-pulse rounded-xl" />
            <div className="bg-surface-2 h-14 animate-pulse rounded-xl" />
          </div>
        )}

        {preview && count === 0 && preview.unplaced.length === 0 && (
          <p className="text-muted text-sm">{t("scheduling.plan.allHaveTime")}</p>
        )}

        {preview && count > 0 && (
          <>
            <p className="text-muted text-sm">{t("scheduling.plan.intro")}</p>
            <div className="flex max-h-[50vh] flex-col gap-4 overflow-y-auto pr-1">
              {groupByDay(preview.placed).map((g) => (
                <section key={g.day} aria-label={g.day}>
                  <h3 className="text-faint mb-1.5 text-xs font-semibold tracking-wide uppercase">
                    {formatDayWord(g.day, g.items[0]!.start, preview.timeZone, t, now, locale)}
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
                            {formatTimeRange(p, preview.timeZone, t, locale)} ·{" "}
                            {formatDuration(
                              (new Date(p.end).getTime() - new Date(p.start).getTime()) / 60_000,
                              locale,
                            )}
                            {p.afterDue && (
                              <span className="text-urgent">{t("scheduling.plan.afterDue")}</span>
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
          <section aria-label={t("scheduling.plan.didntFit")}>
            <h3 className="text-faint mb-1.5 text-xs font-semibold tracking-wide uppercase">
              {t("scheduling.plan.didntFit")}
            </h3>
            <ul className="flex flex-col gap-1.5">
              {preview.unplaced.map((u) => (
                <li key={u.ticketId} className="bg-surface-2 rounded-xl px-3 py-2 text-sm">
                  <span className="font-medium">{u.title}</span>{" "}
                  <span className="text-faint font-mono text-xs">{u.key}</span>
                  <p className="text-muted text-xs">{t(`scheduling.plan.whyNot.${u.reason}`)}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {preview && preview.calendar !== "connected" && count > 0 && (
          <p className="text-faint text-xs">{t("scheduling.plan.noMeetings")}</p>
        )}

        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button variant="primary" onClick={accept} disabled={saving || count === 0}>
            <Icon name="sparkle" size={18} />
            {saving ? t("scheduling.plan.planning") : t("scheduling.plan.button", { count })}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
