import { afterAll, afterEach, describe, expect, it } from "vitest";
import { cleanUp, jsonRequest, makeUser, params, session } from "./helpers";
import { prisma } from "@/server/db/prisma";
import * as ticketsRoute from "@/app/api/workspaces/[workspaceId]/tickets/route";
import * as ticketRoute from "@/app/api/tickets/[ticketId]/route";
import * as reviewRoute from "@/app/api/workspaces/[workspaceId]/review/route";
import * as planRoute from "@/app/api/workspaces/[workspaceId]/plan/route";
import * as undoRoute from "@/app/api/workspaces/[workspaceId]/plan/undo/route";
import { ensureDefaultWorkspace } from "@/features/workspaces/workspace.service";
import { previewPlan } from "@/features/scheduling/scheduling.service";
import { getWeekReview } from "@/features/review/review.service";
import type { PlanResultDto } from "@/features/scheduling/scheduling.types";
import type { WeekReviewDto } from "@/features/review/review.types";
import type { TicketDto } from "@/features/tickets/ticket.types";
import { addDayKey, dayInZone, zonedTime } from "@/lib/zoned-time";

afterEach(async () => {
  session.userId = null;
  await cleanUp();
});
afterAll(async () => {
  await prisma.$disconnect();
});

const ZONE = "America/Chicago";

async function setUp(name = "Mei") {
  const user = await makeUser(name);
  await prisma.user.update({ where: { id: user.id }, data: { timeZone: ZONE } });
  const workspace = await ensureDefaultWorkspace(user.id);
  session.userId = user.id;
  const ws = params({ workspaceId: workspace.id });
  const add = async (body: Record<string, unknown>) =>
    (await (await ticketsRoute.POST(jsonRequest("POST", body), ws)).json()) as TicketDto;
  const patch = (id: string, body: Record<string, unknown>) =>
    ticketRoute.PATCH(jsonRequest("PATCH", body), params({ ticketId: id }));
  return { user, workspace, ws, add, patch };
}

/** Monday of last week, in Chicago, so every time used here is in the past. */
function lastMonday(): string {
  const today = dayInZone(new Date(), ZONE);
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay();
  return addDayKey(today, -((weekday + 6) % 7) - 7);
}
const at = (day: string, minutes: number) => zonedTime(day, minutes, ZONE).toISOString();

describe("weekly review (DB-201)", () => {
  it("groups the week's work and adds up planned hours", async () => {
    const { workspace, ws, add, patch } = await setUp();
    const week = lastMonday();

    const shipped = await add({
      title: "Ship release",
      scheduledStart: at(week, 9 * 60),
      durationMinutes: 90,
    });
    await patch(shipped.id, { status: "DONE" });
    // Finished now, which is after the week: not in last week's Finished.
    const moved = await add({ title: "Write report", scheduledStart: at(week, 13 * 60) });
    await patch(moved.id, { scheduledStart: at(addDayKey(week, 2), 13 * 60) });
    await patch(moved.id, { scheduledStart: at(addDayKey(week, 3), 13 * 60) });
    const late = await add({
      title: "Renew licence",
      dueDate: addDayKey(week, 1),
      priority: "HIGH",
    });
    await add({ title: "Someday idea" });

    // Moves were made today, so they count in this week, not last week.
    const res = await reviewRoute.GET(jsonRequest("GET", undefined, `?week=${week}`), ws);
    expect(res.status).toBe(200);
    const last = (await res.json()) as WeekReviewDto;
    expect(last).toMatchObject({ week, lastDay: addDayKey(week, 6), timeZone: ZONE });
    expect(last.finished).toEqual([]);
    expect(last.open.map((t) => [t.title, t.overdue])).toEqual([
      ["Renew licence", true],
      ["Write report", false],
    ]);
    expect(last.open.find((t) => t.id === moved.id)?.missed).toBe(true);
    expect(last.plannedMinutes).toBe(90 + 60);
    expect(last.calendar).toBe("not_connected");
    expect(last.meetingMinutes).toBe(0);

    const thisWeek = await getWeekReview(session.userId!, workspace.id, addDayKey(week, 7));
    expect(thisWeek.finished.map((t) => t.id)).toEqual([shipped.id]);
    expect(thisWeek.moved.map((t) => [t.id, t.moves])).toEqual([[moved.id, 2]]);
    expect(thisWeek.open.map((t) => t.id)).toContain(late.id);
  });

  it("refuses a bad week and another person's workspace", async () => {
    const { ws } = await setUp();
    const get = (q: string) => reviewRoute.GET(jsonRequest("GET", undefined, q), ws);
    expect((await get("?week=2026-13-40")).status).toBe(400);
    expect((await get("")).status).toBe(400);

    await setUp("Ravi");
    expect((await get(`?week=${lastMonday()}`)).status).toBe(404);
    session.userId = null;
    expect((await get(`?week=${lastMonday()}`)).status).toBe(401);
  });

  it("plans missed work again, and Undo puts it back at its old time", async () => {
    const { user, workspace, ws, add } = await setUp();
    const week = lastMonday();
    const missedAt = at(week, 10 * 60);
    const missed = await add({
      title: "Call the bank",
      scheduledStart: missedAt,
      durationMinutes: 30,
    });
    const fresh = await add({ title: "New task", durationMinutes: 30 });

    // Plain "Plan it for me" leaves missed work alone.
    const plain = await previewPlan(user.id, workspace.id);
    expect(plain.placed.map((p) => p.ticketId)).not.toContain(missed.id);

    const withMissed = await previewPlan(user.id, workspace.id, new Date(), { missed: true });
    const item = withMissed.placed.find((p) => p.ticketId === missed.id)!;
    expect(item.from).toBe(new Date(missedAt).toISOString());
    expect(withMissed.placed.find((p) => p.ticketId === fresh.id)?.from).toBeNull();

    const plan = {
      items: withMissed.placed.map((p) => ({
        ticketId: p.ticketId,
        scheduledStart: p.start,
        ...(p.from ? { from: p.from } : {}),
      })),
    };
    const applied = (await (
      await planRoute.POST(jsonRequest("POST", plan), ws)
    ).json()) as PlanResultDto;
    expect(applied.skipped).toEqual([]);
    expect(applied.tickets.find((t) => t.id === missed.id)?.scheduledStart).toBe(item.start);

    // Applying the same preview again does nothing: the work moved since.
    const again = (await (
      await planRoute.POST(jsonRequest("POST", plan), ws)
    ).json()) as PlanResultDto;
    expect(again.skipped.sort()).toEqual([missed.id, fresh.id].sort());

    const undone = (await (
      await undoRoute.POST(jsonRequest("POST", plan), ws)
    ).json()) as PlanResultDto;
    expect(undone.tickets.find((t) => t.id === missed.id)?.scheduledStart).toBe(
      new Date(missedAt).toISOString(),
    );
    expect(undone.tickets.find((t) => t.id === fresh.id)?.scheduledStart).toBeNull();
  });
});
