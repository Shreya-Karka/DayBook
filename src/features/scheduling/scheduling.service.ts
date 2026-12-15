import "server-only";
import { prisma } from "@/server/db/prisma";
import { DAY_MS, MINUTE } from "@/lib/dates";
import { addDayKey, dayInZone, zonedTime } from "@/lib/zoned-time";
import { NotFoundError } from "@/server/http/errors";
import { getBusy } from "@/features/calendar/calendar.service";
import type { CalendarStatus } from "@/features/calendar/calendar.types";
import { getSettings } from "@/features/settings/settings.service";
import type { UserSettingsDto } from "@/features/settings/settings.types";
import { assertMember } from "@/features/workspaces/workspace.service";
import { toTicketDto } from "@/features/tickets/ticket.mapper";
import * as ticketRepo from "@/features/tickets/ticket.repository";
import { formatTicketKey, planTicketUpdate, toIsoDay } from "@/features/tickets/ticket.rules";
import type { TicketDto } from "@/features/tickets/ticket.types";
import type { Interval } from "./slots";
import { DEFAULT_HORIZON_DAYS, suggestSlots, type SuggestHours } from "./suggest";
import { dayLoads } from "./day-load";
import { buildPlan, compareForPlanning, PLAN_HORIZON_DAYS, type PlanCandidate } from "./plan";
import { MAX_PLAN_ITEMS, type PlanItemsInput } from "./scheduling.schemas";
import type {
  DayLoadsDto,
  PlanPreviewDto,
  PlanResultDto,
  SuggestionsDto,
  TodayDto,
} from "./scheduling.types";
import * as repo from "./scheduling.repository";

/**
 * Scheduling use cases: suggesting free times (DB-30), "Plan it for me"
 * (DB-31) and how full each coming day is (DB-32). Each gathers what is
 * busy (the person's planned tickets and, if connected, their calendar),
 * then lets the pure rules in suggest.ts, plan.ts and day-load.ts decide.
 * A calendar problem never blocks any of them: the answer says whether
 * meetings were included.
 */

interface BusyContext {
  settings: UserSettingsDto;
  hours: SuggestHours;
  busy: Interval[];
  /** Only the calendar's busy times, for screens that draw meetings. */
  meetings: Interval[];
  calendar: CalendarStatus;
}

async function busyContext(
  userId: string,
  now: Date,
  horizonDays: number,
  exceptTicketId?: string,
): Promise<BusyContext> {
  const settings = await getSettings(userId);
  // Look a day back too, so work that started yesterday evening and runs
  // into today still counts as busy, and this morning's meetings still
  // count towards today.
  const from = new Date(now.getTime() - DAY_MS);
  const to = new Date(now.getTime() + (horizonDays + 1) * DAY_MS);

  const [planned, calendar] = await Promise.all([
    repo.findPlannedWork(userId, from, to, exceptTicketId),
    getBusy(userId, { from: from.toISOString(), to: to.toISOString() }),
  ]);

  const meetings: Interval[] = calendar.busy.map((b) => ({
    start: new Date(b.start),
    end: new Date(b.end),
  }));
  const busy: Interval[] = [
    ...planned.flatMap((t) =>
      t.scheduledStart
        ? [
            {
              start: t.scheduledStart,
              end: new Date(t.scheduledStart.getTime() + t.durationMinutes * MINUTE),
            },
          ]
        : [],
    ),
    ...meetings,
  ];

  return {
    settings,
    hours: {
      startMin: settings.workdayStartMin,
      endMin: settings.workdayEndMin,
      days: settings.workDays,
      lunchStartMin: settings.lunchStartMin,
      lunchEndMin: settings.lunchEndMin,
    },
    busy,
    meetings,
    calendar: calendar.status,
  };
}

/** Days shown in the "Needs attention" panel: today and the next six. */
export const DAY_LOAD_DAYS = 7;

/** How full each of the next seven days is, against the person's working day. */
export async function getDayLoads(userId: string, now: Date = new Date()): Promise<DayLoadsDto> {
  const ctx = await busyContext(userId, now, DAY_LOAD_DAYS);
  return {
    days: dayLoads({
      now,
      timeZone: ctx.settings.timeZone,
      hours: ctx.hours,
      busy: ctx.busy,
      days: DAY_LOAD_DAYS,
    }),
    calendar: ctx.calendar,
    timeZone: ctx.settings.timeZone,
  };
}

/**
 * What the Today screen needs from the server (DB-33): the person's day in
 * their own time zone, today's meetings and how full the next seven days
 * are. Tickets come from the workspace's ticket list, which the screen
 * already has, so edits there show on Today at once.
 */
export async function getToday(userId: string, now: Date = new Date()): Promise<TodayDto> {
  const ctx = await busyContext(userId, now, DAY_LOAD_DAYS);
  const timeZone = ctx.settings.timeZone;
  const day = dayInZone(now, timeZone);
  const dayStart = zonedTime(day, 0, timeZone).getTime();
  const dayEnd = zonedTime(addDayKey(day, 1), 0, timeZone).getTime();

  return {
    day,
    timeZone,
    calendar: ctx.calendar,
    meetings: ctx.meetings
      .filter((m) => m.end.getTime() > dayStart && m.start.getTime() < dayEnd)
      .sort((a, b) => a.start.getTime() - b.start.getTime())
      .map((m) => ({ start: m.start.toISOString(), end: m.end.toISOString() })),
    week: dayLoads({ now, timeZone, hours: ctx.hours, busy: ctx.busy, days: DAY_LOAD_DAYS }),
  };
}

/** The three best free times for one ticket. */
export async function suggestForTicket(
  userId: string,
  ticketId: string,
  now: Date = new Date(),
): Promise<SuggestionsDto> {
  const ticket = await ticketRepo.findTicketForUser(ticketId, userId);
  if (!ticket) throw new NotFoundError("ticket");

  const ctx = await busyContext(userId, now, DEFAULT_HORIZON_DAYS, ticket.id);
  const result = suggestSlots({
    now,
    durationMinutes: ticket.durationMinutes,
    timeZone: ctx.settings.timeZone,
    hours: ctx.hours,
    busy: ctx.busy,
    dueDay: toIsoDay(ticket.dueDate),
  });

  return {
    slots: result.slots.map((s) => ({
      start: s.start.toISOString(),
      end: s.end.toISOString(),
      day: s.day,
      dayLoad: s.dayLoad,
      afterDue: s.afterDue,
    })),
    reason: result.reason,
    calendar: ctx.calendar,
    timeZone: ctx.settings.timeZone,
  };
}

/**
 * "Plan it for me", as a preview: where each unplanned ticket in the
 * workspace would go this week. Nothing is saved.
 */
export async function previewPlan(
  userId: string,
  workspaceId: string,
  now: Date = new Date(),
  options: { missed?: boolean } = {},
): Promise<PlanPreviewDto> {
  await assertMember(userId, workspaceId);
  const ctx = await busyContext(userId, now, PLAN_HORIZON_DAYS);
  // Missed work: planned on an earlier day than today and still open.
  const startOfToday = zonedTime(dayInZone(now, ctx.settings.timeZone), 0, ctx.settings.timeZone);
  const rows = await repo.findUnplannedTickets(
    workspaceId,
    500,
    options.missed ? startOfToday : undefined,
  );

  const candidates: PlanCandidate[] = rows.map((r) => ({
    id: r.id,
    priority: r.priority,
    dueDay: toIsoDay(r.dueDate),
    durationMinutes: r.durationMinutes,
    createdAt: r.createdAt,
  }));
  // A plan holds at most MAX_PLAN_ITEMS tickets: the most urgent ones.
  const chosen = candidates.sort(compareForPlanning).slice(0, MAX_PLAN_ITEMS);

  const plan = buildPlan(chosen, {
    now,
    timeZone: ctx.settings.timeZone,
    hours: ctx.hours,
    busy: ctx.busy,
  });

  const byId = new Map(rows.map((r) => [r.id, r]));
  const about = (id: string) => {
    const r = byId.get(id)!;
    return { ticketId: r.id, key: formatTicketKey(r.workspace.key, r.number), title: r.title };
  };

  return {
    placed: plan.placed.map((p) => {
      const r = byId.get(p.id)!;
      return {
        ...about(p.id),
        priority: r.priority,
        dueDate: toIsoDay(r.dueDate),
        start: p.start.toISOString(),
        end: p.end.toISOString(),
        day: dayInZone(p.start, ctx.settings.timeZone),
        afterDue: p.afterDue,
        from: r.scheduledStart?.toISOString() ?? null,
      };
    }),
    unplaced: plan.unplaced.map((u) => ({ ...about(u.id), reason: u.reason })),
    calendar: ctx.calendar,
    timeZone: ctx.settings.timeZone,
  };
}

/**
 * Saves an accepted plan in one go. A ticket that changed since the preview
 * (now planned, done, deleted or moved to another workspace) is left alone
 * and reported as skipped, so accepting an old preview can't undo newer work.
 */
export async function applyPlan(
  userId: string,
  workspaceId: string,
  input: PlanItemsInput,
): Promise<PlanResultDto> {
  await assertMember(userId, workspaceId);
  return setPlannedTimes(userId, workspaceId, input, "apply");
}

/**
 * Takes an accepted plan back (the Undo). Only tickets still at the time the
 * plan gave them lose it; one the person has moved since keeps its new time.
 */
export async function undoPlan(
  userId: string,
  workspaceId: string,
  input: PlanItemsInput,
): Promise<PlanResultDto> {
  await assertMember(userId, workspaceId);
  return setPlannedTimes(userId, workspaceId, input, "undo");
}

async function setPlannedTimes(
  userId: string,
  workspaceId: string,
  input: PlanItemsInput,
  mode: "apply" | "undo",
): Promise<PlanResultDto> {
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    const timeZone = await ticketRepo.findUserTimeZone(userId, tx);
    const tickets: TicketDto[] = [];
    const skipped: string[] = [];

    for (const item of input.items) {
      const before = await ticketRepo.findTicketForUser(item.ticketId, userId, tx);
      const planned = new Date(item.scheduledStart).getTime();
      const earlier = item.from ? new Date(item.from).getTime() : null;
      // Apply only to work still where the preview saw it: unplanned, or at
      // its missed time. Undo only to work still at the time the plan gave.
      const usable =
        before &&
        before.workspaceId === workspaceId &&
        before.status !== "DONE" &&
        (mode === "apply"
          ? (before.scheduledStart?.getTime() ?? null) === earlier
          : before.scheduledStart?.getTime() === planned);
      if (!usable) {
        skipped.push(item.ticketId);
        continue;
      }

      const plan = planTicketUpdate(
        before,
        { scheduledStart: mode === "apply" ? item.scheduledStart : (item.from ?? null) },
        now,
        timeZone,
      );
      const updated = await ticketRepo.updateTicketFields(before.id, plan.changes, tx);
      await ticketRepo.insertEvents(before.id, userId, plan.events, tx);
      tickets.push(toTicketDto(updated));
    }
    return { tickets, skipped };
  });
}
