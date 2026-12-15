import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { cleanUp, jsonRequest, makeUser, params, session } from "./helpers";
import { prisma } from "@/server/db/prisma";
import * as ticketsRoute from "@/app/api/workspaces/[workspaceId]/tickets/route";
import * as todayRoute from "@/app/api/me/today/route";
import type { BusyResponseDto } from "@/features/calendar/calendar.types";
import { ensureDefaultWorkspace } from "@/features/workspaces/workspace.service";
import { getToday } from "@/features/scheduling/scheduling.service";
import type { TodayDto } from "@/features/scheduling/scheduling.types";
import type { TicketDto } from "@/features/tickets/ticket.types";

// The calendar is Google's: answer for it here, so the test needs no network.
const calendar = vi.hoisted(() => ({
  answer: { status: "not_connected", busy: [] } as BusyResponseDto,
  calls: [] as { from: string; to: string }[],
}));
vi.mock("@/features/calendar/calendar.service", () => ({
  getBusy: vi.fn(async (_userId: string, query: { from: string; to: string }) => {
    calendar.calls.push(query);
    return calendar.answer;
  }),
}));

afterEach(async () => {
  session.userId = null;
  calendar.answer = { status: "not_connected", busy: [] };
  calendar.calls = [];
  await cleanUp();
});
afterAll(async () => {
  await prisma.$disconnect();
});

// Monday 4 Jan 2027, 8:00 AM in Chicago.
const NOW = new Date("2027-01-04T14:00:00Z");

async function setUp(name = "Nora", timeZone = "America/Chicago") {
  const user = await makeUser(name);
  await prisma.user.update({ where: { id: user.id }, data: { timeZone } });
  const workspace = await ensureDefaultWorkspace(user.id);
  session.userId = user.id;
  const add = async (body: Record<string, unknown>) =>
    (await (
      await ticketsRoute.POST(jsonRequest("POST", body), params({ workspaceId: workspace.id }))
    ).json()) as TicketDto;
  return { user, workspace, add };
}

describe("the Today screen's data (DB-33)", () => {
  it("gives today in the person's time zone and the next seven days", async () => {
    const { user, add } = await setUp();
    // 1 PM to 3 PM today in Chicago.
    await add({
      title: "Write plan",
      scheduledStart: "2027-01-04T19:00:00Z",
      durationMinutes: 120,
    });

    const out = await getToday(user.id, NOW);
    expect(out.day).toBe("2027-01-04");
    expect(out.timeZone).toBe("America/Chicago");
    expect(out.calendar).toBe("not_connected");
    expect(out.meetings).toEqual([]);
    expect(out.week).toHaveLength(7);
    expect(out.week[0]).toMatchObject({
      day: "2027-01-04",
      plannedMinutes: 120,
      capacityMinutes: 480,
    });
    expect(out.week[6]?.day).toBe("2027-01-10");
  });

  it("knows it is already tomorrow for someone in Tokyo", async () => {
    const { user } = await setUp("Kenji", "Asia/Tokyo");
    const out = await getToday(user.id, NOW); // 11 PM Monday in Tokyo
    expect(out.day).toBe("2027-01-04");
    const later = await getToday(user.id, new Date("2027-01-04T15:30:00Z")); // 12:30 AM Tuesday
    expect(later.day).toBe("2027-01-05");
  });

  it("shows only today's meetings, including this morning's, earliest first", async () => {
    const { user } = await setUp();
    calendar.answer = {
      status: "connected",
      busy: [
        { start: "2027-01-04T21:00:00Z", end: "2027-01-04T22:00:00Z" }, // 3 PM today
        { start: "2027-01-04T13:00:00Z", end: "2027-01-04T13:30:00Z" }, // 7 AM today, already over
        { start: "2027-01-05T15:00:00Z", end: "2027-01-05T16:00:00Z" }, // tomorrow
        { start: "2027-01-03T23:00:00Z", end: "2027-01-04T00:00:00Z" }, // yesterday evening
      ],
    };

    const out = await getToday(user.id, NOW);
    expect(out.calendar).toBe("connected");
    expect(out.meetings).toEqual([
      { start: "2027-01-04T13:00:00.000Z", end: "2027-01-04T13:30:00.000Z" },
      { start: "2027-01-04T21:00:00.000Z", end: "2027-01-04T22:00:00.000Z" },
    ]);
    // Meetings count towards how full each day is.
    expect(out.week[0]?.plannedMinutes).toBe(90);
    expect(out.week[1]?.plannedMinutes).toBe(60);
    // The calendar is read from a day back, so this morning is included.
    expect(new Date(calendar.calls[0]!.from).getTime()).toBeLessThanOrEqual(
      new Date("2027-01-04T06:00:00Z").getTime(),
    );
  });

  it("keeps working when the calendar doesn't answer", async () => {
    const { user } = await setUp();
    calendar.answer = { status: "unavailable", busy: [] };
    const out = await getToday(user.id, NOW);
    expect(out.calendar).toBe("unavailable");
    expect(out.week).toHaveLength(7);
  });

  it("counts a meeting and a ticket at the same time once", async () => {
    const { user, add } = await setUp();
    await add({ title: "Overlap", scheduledStart: "2027-01-04T21:00:00Z", durationMinutes: 60 });
    calendar.answer = {
      status: "connected",
      busy: [{ start: "2027-01-04T21:00:00Z", end: "2027-01-04T22:00:00Z" }],
    };
    const out = await getToday(user.id, NOW);
    expect(out.week[0]?.plannedMinutes).toBe(60);
  });

  it("answers the signed-in person over the API and refuses when signed out", async () => {
    await setUp();
    const res = await todayRoute.GET(jsonRequest("GET"), params({}));
    expect(res.status).toBe(200);
    const body = (await res.json()) as TodayDto;
    expect(body.week).toHaveLength(7);
    expect(body.day).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    session.userId = null;
    const out = await todayRoute.GET(jsonRequest("GET"), params({}));
    expect(out.status).toBe(401);
  });
});
