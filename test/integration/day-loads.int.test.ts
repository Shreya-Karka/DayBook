import { afterAll, afterEach, describe, expect, it } from "vitest";
import { cleanUp, jsonRequest, makeUser, params, session } from "./helpers";
import { prisma } from "@/server/db/prisma";
import * as ticketsRoute from "@/app/api/workspaces/[workspaceId]/tickets/route";
import * as ticketRoute from "@/app/api/tickets/[ticketId]/route";
import * as dayLoadsRoute from "@/app/api/me/day-loads/route";
import { ensureDefaultWorkspace } from "@/features/workspaces/workspace.service";
import { getDayLoads } from "@/features/scheduling/scheduling.service";
import type { DayLoadsDto } from "@/features/scheduling/scheduling.types";
import type { TicketDto } from "@/features/tickets/ticket.types";

afterEach(async () => {
  session.userId = null;
  await cleanUp();
});
afterAll(async () => {
  await prisma.$disconnect();
});

// Monday 4 Jan 2027, 8:00 AM in Chicago.
const NOW = new Date("2027-01-04T14:00:00Z");

async function setUp(name = "Nora") {
  const user = await makeUser(name);
  await prisma.user.update({ where: { id: user.id }, data: { timeZone: "America/Chicago" } });
  const workspace = await ensureDefaultWorkspace(user.id);
  session.userId = user.id;
  const add = async (body: Record<string, unknown>) =>
    (await (
      await ticketsRoute.POST(jsonRequest("POST", body), params({ workspaceId: workspace.id }))
    ).json()) as TicketDto;
  return { user, workspace, add };
}

describe("how full each day is (DB-32)", () => {
  it("adds up planned work per day in the person's time zone", async () => {
    const { user, add } = await setUp();
    // Tuesday: 6h + 4h = 10h against an 8h day (9 to 5, no lunch by default).
    await add({ title: "Deep work", scheduledStart: "2027-01-05T15:00:00Z", durationMinutes: 360 });
    await add({
      title: "Evening push",
      scheduledStart: "2027-01-05T22:00:00Z",
      durationMinutes: 240,
    });
    // Saturday: 1h on a day off.
    await add({
      title: "Weekend tidy",
      scheduledStart: "2027-01-09T16:00:00Z",
      durationMinutes: 60,
    });

    const out = await getDayLoads(user.id, NOW);
    expect(out.timeZone).toBe("America/Chicago");
    expect(out.calendar).toBe("not_connected");
    expect(out.days).toHaveLength(7);
    expect(out.days[1]).toEqual({
      day: "2027-01-05",
      plannedMinutes: 600,
      capacityMinutes: 480,
      overMinutes: 120,
      workDay: true,
    });
    expect(out.days[5]).toMatchObject({ day: "2027-01-09", workDay: false, plannedMinutes: 60 });
    expect(out.days[0]?.overMinutes).toBe(0);
  });

  it("leaves out done and deleted tickets and other people's plans", async () => {
    const { user, add } = await setUp();
    const done = await add({
      title: "Done",
      scheduledStart: "2027-01-05T15:00:00Z",
      durationMinutes: 480,
    });
    await ticketRoute.PATCH(
      jsonRequest("PATCH", { status: "DONE" }),
      params({ ticketId: done.id }),
    );
    const gone = await add({
      title: "Gone",
      scheduledStart: "2027-01-05T15:00:00Z",
      durationMinutes: 480,
    });
    await ticketRoute.DELETE(jsonRequest("DELETE"), params({ ticketId: gone.id }));

    const other = await setUp("Omar");
    await other.add({
      title: "Theirs",
      scheduledStart: "2027-01-05T15:00:00Z",
      durationMinutes: 600,
    });

    const out = await getDayLoads(user.id, NOW);
    expect(out.days[1]?.plannedMinutes).toBe(0);
  });

  it("answers the signed-in person over the API and refuses when signed out", async () => {
    await setUp();
    const res = await dayLoadsRoute.GET(jsonRequest("GET"), params({}));
    expect(res.status).toBe(200);
    const body = (await res.json()) as DayLoadsDto;
    expect(body.days).toHaveLength(7);

    session.userId = null;
    const out = await dayLoadsRoute.GET(jsonRequest("GET"), params({}));
    expect(out.status).toBe(401);
  });
});
