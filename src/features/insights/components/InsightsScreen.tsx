"use client";

import { useTranslations } from "next-intl";
import useSWR from "swr";
import { cn } from "@/lib/cn";
import { formatDuration } from "@/lib/dates";
import { fetcher } from "@/lib/http-client";
import { ReviewViews } from "@/features/review/components/ReviewViews";
import { useChosenWeek, WeekPicker, weekLabel } from "@/features/review/components/WeekPicker";
import { PriorityDot } from "@/features/tickets/components/PriorityPill";
import { TicketPanelHost } from "@/features/tickets/components/TicketPanelHost";
import { useOpenTicket } from "@/features/tickets/hooks/useOpenTicket";
import { useWorkspaceTickets } from "@/features/tickets/hooks/useWorkspaceTickets";
import { PRIORITY_STYLE } from "@/features/tickets/ticket.format";
import { percentChange } from "../insights.rules";
import { insightsKey, type InsightsDto, type WeekInsightsDto } from "../insights.types";

/**
 * Insights (DB-226): where a week's planned time went. Planned hours next
 * to the part that got done, the same for the week before, the split by
 * urgency, and the work that keeps moving so it can be split or dropped.
 * Planned hours use the same rule as the weekly review, so they match.
 */
export function InsightsScreen({ workspaceId }: { workspaceId: string }) {
  const t = useTranslations("insights");
  const picker = useChosenWeek();
  const { ready, week, locale } = picker;
  const data = useWorkspaceTickets(workspaceId);
  const [openId, setOpenId] = useOpenTicket(data);
  const { data: insights, error } = useSWR<InsightsDto>(
    ready ? insightsKey(workspaceId, week) : null,
    fetcher,
  );

  return (
    <div className="flex flex-col gap-6">
      <ReviewViews workspaceId={workspaceId} current="insights" />
      <header>
        <h1 className="font-display text-3xl font-bold tracking-tight">{t("title")}</h1>
        <p className="text-muted mt-1 text-sm">{t("intro")}</p>
        <WeekPicker picker={picker} />
      </header>

      {error ? (
        <div role="alert" className="bg-urgent-soft text-urgent rounded-2xl px-5 py-4 text-sm">
          {t("failed")}
        </div>
      ) : !insights ? (
        <div className="flex flex-col gap-3" aria-busy="true" aria-label={t("loading")}>
          {[0, 1, 2].map((i) => (
            <div key={i} className="bg-surface-2 h-20 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : (
        <>
          <Tiles insights={insights} locale={locale} />
          <div className="grid gap-6 lg:grid-cols-2">
            <PlannedVsDone insights={insights} locale={locale} />
            <ByPriority week={insights.current} locale={locale} />
          </div>
          <MostMoved week={insights.current} onOpen={setOpenId} />
        </>
      )}

      <TicketPanelHost data={data} openId={openId} onOpen={setOpenId} />
    </div>
  );
}

function Change({ current, previous }: { current: number; previous: number }) {
  const t = useTranslations("insights");
  const change = percentChange(current, previous);
  if (change === null) return <p className="text-faint mt-1 text-xs">{t("noLastWeek")}</p>;
  return (
    <p className="text-muted mt-1 text-xs">
      {change > 0
        ? t("upOnLastWeek", { percent: change })
        : change < 0
          ? t("downOnLastWeek", { percent: -change })
          : t("sameAsLastWeek")}
    </p>
  );
}

function Tiles({ insights, locale }: { insights: InsightsDto; locale: string }) {
  const t = useTranslations("insights");
  const { current, previous } = insights;
  const donePercent =
    current.plannedMinutes > 0
      ? Math.round((current.doneMinutes / current.plannedMinutes) * 100)
      : null;
  return (
    <dl className="grid gap-3 sm:grid-cols-3">
      <div className="bg-surface border-line shadow-card rounded-3xl border px-5 py-4">
        <dt className="text-muted text-sm font-semibold">{t("planned")}</dt>
        <dd className="font-display mt-1 text-3xl font-bold tabular-nums">
          {formatDuration(current.plannedMinutes, locale)}
        </dd>
        <dd>
          <Change current={current.plannedMinutes} previous={previous.plannedMinutes} />
        </dd>
      </div>
      <div className="bg-success-soft shadow-card rounded-3xl px-5 py-4">
        <dt className="text-muted text-sm font-semibold">{t("done")}</dt>
        <dd className="font-display mt-1 text-3xl font-bold tabular-nums">
          {formatDuration(current.doneMinutes, locale)}
        </dd>
        {donePercent !== null && (
          <dd className="text-muted mt-1 text-xs">{t("doneOf", { percent: donePercent })}</dd>
        )}
      </div>
      <div className="bg-high-soft shadow-card rounded-3xl px-5 py-4">
        <dt className="text-muted text-sm font-semibold">{t("movedOften")}</dt>
        <dd className="font-display mt-1 text-3xl font-bold tabular-nums">
          {current.movedTwiceOrMore}
        </dd>
        <dd>
          <Change current={current.movedTwiceOrMore} previous={previous.movedTwiceOrMore} />
        </dd>
      </div>
    </dl>
  );
}

function Card({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section
      aria-labelledby={id}
      className="bg-surface shadow-card border-line flex flex-col gap-3 rounded-3xl border px-5 py-5"
    >
      <h2 id={id} className="font-display text-lg font-bold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function PlannedVsDone({ insights, locale }: { insights: InsightsDto; locale: string }) {
  const t = useTranslations("insights");
  const weeks: [string, WeekInsightsDto][] = [
    [t("thisWeek"), insights.current],
    [t("lastWeek"), insights.previous],
  ];
  const max = Math.max(insights.current.plannedMinutes, insights.previous.plannedMinutes, 1);
  return (
    <Card id="insights-planned-done" title={t("plannedVsDone")}>
      <dl className="flex flex-col gap-4">
        {weeks.map(([name, w]) => (
          <div key={w.week} className="flex flex-col gap-1.5">
            <dt className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
              <span className="font-semibold">{name}</span>
              <span className="text-faint text-xs">{weekLabel(w.week, w.lastDay, locale)}</span>
            </dt>
            <dd className="flex flex-col gap-1">
              <div className="bg-surface-2 relative h-3 overflow-hidden rounded-full" aria-hidden>
                <div
                  className="bg-sage absolute inset-y-0 left-0 rounded-full"
                  style={{ width: `${(w.plannedMinutes / max) * 100}%` }}
                />
                <div
                  className="bg-medium absolute inset-y-0 left-0 rounded-full"
                  style={{ width: `${(w.doneMinutes / max) * 100}%` }}
                />
              </div>
              <span className="text-muted text-xs tabular-nums">
                {t("doneOfPlanned", {
                  done: formatDuration(w.doneMinutes, locale),
                  planned: formatDuration(w.plannedMinutes, locale),
                })}
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function ByPriority({ week, locale }: { week: WeekInsightsDto; locale: string }) {
  const t = useTranslations();
  const max = Math.max(...week.byPriority.map((p) => p.minutes), 1);
  return (
    <Card id="insights-by-priority" title={t("insights.byPriority")}>
      {week.byPriority.length === 0 ? (
        <p className="text-faint text-sm">{t("insights.nothingPlanned")}</p>
      ) : (
        <>
          <p className="text-faint -mt-2 text-xs">{t("insights.byPriorityNote")}</p>
          <dl className="flex flex-col gap-2">
            {week.byPriority.map((p) => (
              <div
                key={p.priority}
                className="grid grid-cols-[5.5rem_1fr_auto] items-center gap-3 text-sm"
              >
                <dt className="text-muted flex items-center gap-2">
                  <span
                    aria-hidden
                    className={cn("size-2 rounded-full", PRIORITY_STYLE[p.priority].dot)}
                  />
                  {t(`tickets.priority.${p.priority}`)}
                </dt>
                <div className="bg-surface-2 h-2.5 overflow-hidden rounded-full" aria-hidden>
                  <div
                    className={cn("h-full rounded-full", PRIORITY_STYLE[p.priority].stripe)}
                    style={{ width: `${(p.minutes / max) * 100}%` }}
                  />
                </div>
                <dd className="font-medium tabular-nums">{formatDuration(p.minutes, locale)}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </Card>
  );
}

function MostMoved({ week, onOpen }: { week: WeekInsightsDto; onOpen: (id: string) => void }) {
  const t = useTranslations();
  return (
    <Card id="insights-most-moved" title={t("insights.mostMoved")}>
      {week.mostMoved.length === 0 ? (
        <p className="text-faint text-sm">{t("insights.noneMoved")}</p>
      ) : (
        <>
          <p className="text-muted -mt-2 text-sm">{t("insights.mostMovedHint")}</p>
          <ul className="flex flex-col gap-1">
            {week.mostMoved.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onOpen(item.id)}
                  className="hover:bg-surface-2 flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm"
                >
                  <PriorityDot priority={item.priority} />
                  <span className="text-faint shrink-0 font-mono text-xs">{item.key}</span>
                  <span className="min-w-0 flex-1 truncate">{item.title}</span>
                  <span className="bg-high-soft text-high shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold">
                    {t("warnings.movedTimes", { count: item.moves })}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
