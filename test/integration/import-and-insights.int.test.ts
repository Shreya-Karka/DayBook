import { afterAll, afterEach, describe, expect, it } from "vitest";
import { cleanUp, jsonRequest, makeUser, params, session } from "./helpers";
import { prisma } from "@/server/db/prisma";
import * as importRoute from "@/app/api/workspaces/[workspaceId]/import/jira/route";
import * as insightsRoute from "@/app/api/workspaces/[workspaceId]/insights/route";
import * as ticketsRoute from "@/app/api/workspaces/[workspaceId]/tickets/route";
import * as ticketRoute from "@/app/api/tickets/[ticketId]/route";
import { ensureDefaultWorkspace } from "@/features/workspaces/workspace.service";
import { IMPORT_MAX_BYTES } from "@/features/import/import.types";
import type { ImportPreviewDto, ImportResultDto } from "@/features/import/import.types";
import type { InsightsDto } from "@/features/insights/insights.types";
import type { TicketDto } from "@/features/tickets/ticket.types";
import { addDayKey, dayInZone, zonedTime } from "@/lib/zoned-time";

/**
 * Release 2 features against a real database (DB-258): the Jira import
 * (DB-228) and Insights (DB-226). The rules are unit tested; these check the
 * routes, the saving and who may use them.
 */

afterEach(async () => {
  session.userId = null;
  await cleanUp();
});
afterAll(async () => {
  await prisma.$disconnect();
});

const ZONE = "America/Chicago";
type WorkspaceParams = ReturnType<typeof params<{ workspaceId: string }>>;

async function signedIn(name: string) {
  const user = await makeUser(name);
  await prisma.user.update({ where: { id: user.id }, data: { timeZone: ZONE } });
  const workspace = await ensureDefaultWorkspace(user.id);
  session.userId = user.id;
  return { user, workspace, ws: params({ workspaceId: workspace.id }) };
}

const EXPORT = [
  "Summary,Issue key,Issue id,Issue Type,Status,Priority,Description,Due date",
  "Fix login,WEB-1,10001,Bug,In Progress,Highest,Users can't sign in,15/Dec/26 12:00 AM",
  "Write docs,WEB-2,10002,Task,Done,Low,,",
  ",WEB-3,10003,Task,To Do,Medium,No summary here,",
].join("\n");

const send = (ws: WorkspaceParams, csv: string, save: boolean) =>
  importRoute.POST(jsonRequest("POST", { csv, save }), ws);

describe("Jira import (DB-228)", () => {
  it("previews without saving anything", async () => {
    const { workspace, ws } = await signedIn("Ravi");
    const res = await send(ws, EXPORT, false);
    expect(res.status).toBe(200);
    const preview = (await res.json()) as ImportPreviewDto;
    expect(preview.newTickets.map((t) => t.key)).toEqual(["WEB-1", "WEB-2"]);
    expect(preview.alreadyHere).toEqual([]);
    expect(preview.problems).toEqual([{ line: 4, key: "WEB-3", reason: "noSummary" }]);
    expect(await prisma.ticket.count({ where: { workspaceId: workspace.id } })).toBe(0);
  });

  it("saves new tickets with numbers and history, and skips them on a second import", async () => {
    const { workspace, ws } = await signedIn("Ravi");
    const first = (await (await send(ws, EXPORT, true)).json()) as ImportResultDto;
    expect(first).toEqual({ created: 2, alreadyHere: 0, skipped: 1 });

    const tickets = await prisma.ticket.findMany({
      where: { workspaceId: workspace.id },
      orderBy: { number: "asc" },
      include: { events: true },
    });
    expect(tickets.map((t) => [t.number, t.externalKey, t.status, t.priority])).toEqual([
      [1, "WEB-1", "IN_PROGRESS", "URGENT"],
      [2, "WEB-2", "DONE", "LOW"],
    ]);
    expect(tickets[1]?.completedAt).not.toBeNull();
    expect(tickets.every((t) => t.events.some((e) => e.type === "CREATED"))).toBe(true);

    // A ticket made by hand afterwards takes the next number.
    const made = await ticketsRoute.POST(jsonRequest("POST", { title: "By hand" }), ws);
    expect(((await made.json()) as TicketDto).key).toMatch(/-3$/);

    const again = (await (await send(ws, EXPORT, true)).json()) as ImportResultDto;
    expect(again).toEqual({ created: 0, alreadyHere: 2, skipped: 1 });
    expect(await prisma.ticket.count({ where: { workspaceId: workspace.id } })).toBe(3);
  });

  it("refuses a file that is too big", async () => {
    const { ws } = await signedIn("Ravi");
    const res = await send(ws, "x".repeat(IMPORT_MAX_BYTES + 1), false);
    expect(res.status).toBe(400);
  });

  it("refuses a file with no Jira columns", async () => {
    const { ws } = await signedIn("Ravi");
    const res = await send(ws, "name,age\nAsha,30", false);
    expect(res.status).toBe(400);
  });

  it("refuses someone who isn't in the workspace", async () => {
    const { workspace, ws } = await signedIn("Ravi");
    await signedIn("Outsider");
    const res = await send(ws, EXPORT, true);
    expect(res.status).toBe(404);
    expect(await prisma.ticket.count({ where: { workspaceId: workspace.id } })).toBe(0);
  });

  it("refuses a signed-out visitor", async () => {
    const { ws } = await signedIn("Ravi");
    session.userId = null;
    expect((await send(ws, EXPORT, false)).status).toBe(401);
  });
});

/** Monday of last week in Chicago, so every time used is in the past. */
function lastMonday(): string {
  const today = dayInZone(new Date(), ZONE);
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay();
  return addDayKey(today, -((weekday + 6) % 7) - 7);
}
const at = (day: string, minutes: number) => zonedTime(day, minutes, ZONE).toISOString();

describe("Insights (DB-226)", () => {
  const get = (ws: WorkspaceParams, week: string) =>
    insightsRoute.GET(jsonRequest("GET", undefined, `?week=${week}`), ws);

  it("adds up planned and done time by priority, next to the week before", async () => {
    const { ws } = await signedIn("Mei");
    const week = lastMonday();
    const add = async (body: Record<string, unknown>) =>
      (await (await ticketsRoute.POST(jsonRequest("POST", body), ws)).json()) as TicketDto;

    const done = await add({
      title: "Ship release",
      priority: "URGENT",
      scheduledStart: at(week, 9 * 60),
      durationMinutes: 90,
    });
    await ticketRoute.PATCH(
      jsonRequest("PATCH", { status: "DONE" }),
      params({ ticketId: done.id }),
    );
    await add({
      title: "Write report",
      priority: "LOW",
      scheduledStart: at(addDayKey(week, 2), 13 * 60),
      durationMinutes: 30,
    });
    await add({
      title: "Old work",
      scheduledStart: at(addDayKey(week, -7), 10 * 60),
      durationMinutes: 60,
    });

    const res = await get(ws, week);
    expect(res.status).toBe(200);
    const insights = (await res.json()) as InsightsDto;
    expect(insights.timeZone).toBe(ZONE);
    expect(insights.current).toMatchObject({
      week,
      lastDay: addDayKey(week, 6),
      plannedMinutes: 120,
      doneMinutes: 90,
    });
    const byPriority = Object.fromEntries(
      insights.current.byPriority.map((p) => [p.priority, p.minutes]),
    );
    expect(byPriority).toMatchObject({ URGENT: 90, LOW: 30 });
    expect(insights.previous).toMatchObject({
      week: addDayKey(week, -7),
      plannedMinutes: 60,
      doneMinutes: 0,
    });
  });

  it("refuses someone who isn't in the workspace, and a signed-out visitor", async () => {
    const { ws } = await signedIn("Mei");
    await signedIn("Outsider");
    expect((await get(ws, lastMonday())).status).toBe(404);
    session.userId = null;
    expect((await get(ws, lastMonday())).status).toBe(401);
  });

  it("refuses a week that isn't a date", async () => {
    const { ws } = await signedIn("Mei");
    expect((await get(ws, "not-a-day")).status).toBe(400);
  });
});
