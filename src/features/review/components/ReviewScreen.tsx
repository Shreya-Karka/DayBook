"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import useSWR from "swr";
import { Button, IconButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { fetcher } from "@/lib/http-client";
import { formatDuration } from "@/lib/dates";
import { addDayKey, dayInZone } from "@/lib/zoned-time";
import { weekStart } from "@/features/calendar-view/calendar-view";
import { PlanDialog } from "@/features/scheduling/components/PlanDialog";
import { useFormats } from "@/features/settings/hooks/useFormats";
import { settingsKey, type UserSettingsDto } from "@/features/settings/settings.types";
import { PriorityDot } from "@/features/tickets/components/PriorityPill";
import { TicketPanelHost } from "@/features/tickets/components/TicketPanelHost";
import { useOpenTicket } from "@/features/tickets/hooks/useOpenTicket";
import { useWorkspaceTickets } from "@/features/tickets/hooks/useWorkspaceTickets";
import { summaryText } from "../review.rules";
import { reviewKey, type ReviewTicketDto, type WeekReviewDto } from "../review.types";

/** "Dec 7 – 13" (or across months and years as needed), from day keys. */
function weekLabel(first: string, last: string, locale: string): string {
  const d = (k: string) => new Date(`${k}T12:00:00Z`);
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).formatRange(d(first), d(last));
}

/**
 * The weekly review (DB-201): what got finished, what moved and what is
 * still open, with planned hours next to meeting hours. From here the open
 * work can be planned into the coming days, and a plain summary copied for
 * a standup.
 */
export function ReviewScreen({ workspaceId }: { workspaceId: string }) {
  const t = useTranslations();
  const toast = useToast();
  const { locale, weekStart: firstDay } = useFormats();
  const { data: settings } = useSWR<UserSettingsDto>(settingsKey, fetcher);
  const data = useWorkspaceTickets(workspaceId);
  const [openId, setOpenId] = useOpenTicket(data);
  const [planning, setPlanning] = useState(false);

  const today = dayInZone(new Date(), settings?.timeZone ?? "UTC");
  const thisWeek = weekStart(today, firstDay);
  const [chosen, setChosen] = useState<string | null>(null);
  const week = chosen ?? thisWeek;
  const isThisWeek = week === thisWeek;

  const {
    data: review,
    error,
    mutate,
  } = useSWR<WeekReviewDto>(settings ? reviewKey(workspaceId, week) : null, fetcher);

  const label = weekLabel(week, addDayKey(week, 6), locale);
  const empty = review && review.finished.length + review.moved.length + review.open.length === 0;

  async function copySummary() {
    if (!review) return;
    const text = summaryText(review, {
      heading: t("review.summary.heading", { week: label }),
      finished: t("review.finished"),
      moved: t("review.moved"),
      open: t("review.open"),
      nothing: t("review.empty"),
      movedTimes: (count) => t("warnings.movedTimes", { count }),
      overdue: t("review.overdue"),
      hours: t("review.summary.hours", {
        planned: formatDuration(review.plannedMinutes, locale),
        meetings: formatDuration(review.meetingMinutes, locale),
      }),
    });
    try {
      await navigator.clipboard.writeText(text);
      toast({ message: t("review.copied") });
    } catch {
      toast({ message: t("review.copyFailed"), tone: "error" });
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">{t("review.title")}</h1>
          <div className="mt-1 flex items-center gap-1">
            <IconButton
              aria-label={t("review.previous")}
              size="sm"
              onClick={() => setChosen(addDayKey(week, -7))}
            >
              <Icon name="chevronLeft" size={16} />
            </IconButton>
            <p className="text-muted min-w-32 text-center text-sm font-medium" aria-live="polite">
              {isThisWeek ? t("review.thisWeek", { week: label }) : label}
            </p>
            <IconButton
              aria-label={t("review.next")}
              size="sm"
              disabled={isThisWeek || week > thisWeek}
              onClick={() => setChosen(addDayKey(week, 7))}
            >
              <Icon name="chevronRight" size={16} />
            </IconButton>
            {!isThisWeek && (
              <Button size="sm" variant="ghost" onClick={() => setChosen(null)}>
                {t("review.backToThisWeek")}
              </Button>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => void copySummary()} disabled={!review}>
            <Icon name="note" size={16} />
            {t("review.copy")}
          </Button>
          <Button size="sm" variant="primary" onClick={() => setPlanning(true)}>
            <Icon name="sparkle" size={16} />
            {t("review.planOpen")}
          </Button>
        </div>
      </header>

      {error ? (
        <div role="alert" className="bg-urgent-soft text-urgent rounded-2xl px-5 py-4 text-sm">
          {t("review.failed")}
        </div>
      ) : !review ? (
        <div className="flex flex-col gap-3" aria-busy="true" aria-label={t("review.loading")}>
          {[0, 1, 2].map((i) => (
            <div key={i} className="bg-surface-2 h-20 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : (
        <>
          <dl className="grid grid-cols-3 gap-3">
            {(
              [
                ["finished", review.finished.length],
                ["moved", review.moved.length],
                ["open", review.open.length],
              ] as const
            ).map(([name, count]) => (
              <div
                key={name}
                className={cn("shadow-card rounded-3xl px-4 py-4 sm:px-5", STAT_TILE[name])}
              >
                <dt className="text-muted text-xs font-semibold sm:text-sm">
                  {t(`review.${name}`)}
                </dt>
                <dd className="font-display mt-1 text-3xl font-bold tabular-nums sm:text-4xl">
                  {count}
                </dd>
              </div>
            ))}
          </dl>

          <HoursBars review={review} locale={locale} />

          {empty ? (
            <p className="border-line text-muted rounded-2xl border border-dashed px-5 py-8 text-center text-sm">
              {isThisWeek ? t("review.emptyThisWeek") : t("review.empty")}
            </p>
          ) : (
            <div className="grid gap-6 lg:grid-cols-3">
              <Group
                title={t("review.finished")}
                none={t("review.noneFinished")}
                items={review.finished}
                onOpen={setOpenId}
                note={() => null}
              />
              <Group
                title={t("review.moved")}
                none={t("review.noneMoved")}
                items={review.moved}
                onOpen={setOpenId}
                note={(item) =>
                  "moves" in item ? t("warnings.movedTimes", { count: item.moves as number }) : null
                }
              />
              <Group
                title={t("review.open")}
                none={t("review.noneOpen")}
                items={review.open}
                onOpen={setOpenId}
                note={(item) =>
                  "overdue" in item && item.overdue
                    ? t("review.overdue")
                    : "missed" in item && item.missed
                      ? t("review.missed")
                      : null
                }
                warn={(item) => "overdue" in item && Boolean(item.overdue)}
              />
            </div>
          )}
        </>
      )}

      <PlanDialog
        workspaceId={workspaceId}
        missed
        open={planning}
        onClose={() => setPlanning(false)}
        onPlanned={(result, plan) => {
          data.onPlanned(result, plan);
          void mutate();
        }}
      />
      <TicketPanelHost data={data} openId={openId} onOpen={setOpenId} />
    </div>
  );
}

function HoursBars({ review, locale }: { review: WeekReviewDto; locale: string }) {
  const t = useTranslations();
  const max = Math.max(review.plannedMinutes, review.meetingMinutes, 1);
  const rows = [
    { name: t("review.plannedHours"), minutes: review.plannedMinutes, bar: "bg-accent" },
    { name: t("review.meetingHours"), minutes: review.meetingMinutes, bar: "bg-faint" },
  ];
  return (
    <section
      aria-labelledby="review-hours"
      className="bg-surface shadow-card border-line flex flex-col gap-3 rounded-3xl border px-5 py-5"
    >
      <h2 id="review-hours" className="font-display text-lg font-bold">
        {t("review.hours")}
      </h2>
      <dl className="flex flex-col gap-2">
        {rows.map((r) => (
          <div key={r.name} className="grid grid-cols-[7rem_1fr_auto] items-center gap-3 text-sm">
            <dt className="text-muted">{r.name}</dt>
            <div className="bg-surface-2 h-2.5 overflow-hidden rounded-full" aria-hidden>
              <div
                className={cn("h-full rounded-full", r.bar)}
                style={{ width: `${(r.minutes / max) * 100}%` }}
              />
            </div>
            <dd className="font-medium tabular-nums">{formatDuration(r.minutes, locale)}</dd>
          </div>
        ))}
      </dl>
      {review.calendar !== "connected" && (
        <p className="text-faint text-xs">{t("review.noCalendar")}</p>
      )}
    </section>
  );
}

function Group<T extends ReviewTicketDto>({
  title,
  none,
  items,
  onOpen,
  note,
  warn = () => false,
}: {
  title: string;
  none: string;
  items: T[];
  onOpen: (id: string) => void;
  note: (item: T) => string | null;
  warn?: (item: T) => boolean;
}) {
  const id = `review-${title.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-2">
      <h2 id={id} className="font-display text-lg font-bold">
        {title} <span className="text-muted text-sm font-medium">({items.length})</span>
      </h2>
      {items.length === 0 ? (
        <p className="text-faint text-sm">{none}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {items.map((item) => {
            const words = note(item);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onOpen(item.id)}
                  className="hover:bg-surface-2 flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm"
                >
                  <PriorityDot priority={item.priority} />
                  <span className="text-faint shrink-0 font-mono text-xs">{item.key}</span>
                  <span
                    className={cn(
                      "min-w-0 flex-1 truncate",
                      item.status === "DONE" && "text-muted line-through",
                    )}
                  >
                    {item.title}
                  </span>
                  {words && (
                    <span
                      className={cn(
                        "shrink-0 text-xs font-medium",
                        warn(item) ? "text-urgent" : "text-muted",
                      )}
                    >
                      {words}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** The three counts each get a colour: finished green, moved amber, still open plain (DB-224). */
const STAT_TILE = {
  finished: "bg-success-soft",
  moved: "bg-high-soft",
  open: "bg-surface border border-line",
} as const;
