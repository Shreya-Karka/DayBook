import { afterAll, afterEach, describe, expect, it } from "vitest";
import { cleanUp, jsonRequest, makeUser, params, session } from "./helpers";
import { prisma } from "@/server/db/prisma";
import * as ticketsRoute from "@/app/api/workspaces/[workspaceId]/tickets/route";
import * as ticketRoute from "@/app/api/tickets/[ticketId]/route";
import * as suggestionsRoute from "@/app/api/tickets/[ticketId]/suggestions/route";
import { ensureDefaultWorkspace } from "@/features/workspaces/workspace.service";
import { suggestForTicket } from "@/features/scheduling/scheduling.service";
import type { SuggestionsDto } from "@/features/scheduling/scheduling.types";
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

describe("suggested free times (DB-30)", () => {
  it("works around planned tickets in the person's own time zone", async () => {
    const { user, add } = await setUp();
    const ticket = await add({ title: "Write the report", durationMinutes: 60 });
    // Monday 9 to 11 AM is already planned.
    await add({
      title: "Standup prep",
      scheduledStart: "2027-01-04T15:00:00Z",
      durationMinutes: 120,
    });

    const out = await suggestForTicket(user.id, ticket.id, NOW);
    expect(out).toMatchObject({
      reason: null,
      calendar: "not_connected",
      timeZone: "America/Chicago",
    });
    expect(out.slots.map((s) => [s.start, s.end])).toEqual([
      ["2027-01-04T17:00:00.000Z", "2027-01-04T18:00:00.000Z"], // Mon 11 AM
      ["2027-01-05T15:00:00.000Z", "2027-01-05T16:00:00.000Z"], // Tue 9 AM
      ["2027-01-06T15:00:00.000Z", "2027-01-06T16:00:00.000Z"], // Wed 9 AM
    ]);
    expect(out.slots[0]?.dayLoad).toBe(0.25);
  });

  it("ignores done and deleted work, and the ticket itself", async () => {
    const { user, add } = await setUp();
    const ticket = await add({
      title: "Write the report",
      scheduledStart: "2027-01-04T15:00:00Z",
      durationMinutes: 60,
    });
    const done = await add({ title: "Old", scheduledStart: "2027-01-04T15:00:00Z" });
    await ticketRoute.PATCH(
      jsonRequest("PATCH", { status: "DONE" }),
      params({ ticketId: done.id }),
    );
    const gone = await add({ title: "Gone", scheduledStart: "2027-01-04T15:00:00Z" });
    await ticketRoute.DELETE(jsonRequest("DELETE"), params({ ticketId: gone.id }));

    const out = await suggestForTicket(user.id, ticket.id, NOW);
    expect(out.slots[0]?.start).toBe("2027-01-04T15:00:00.000Z");
  });

  it("doesn't count other people's plans", async () => {
    const { user, add } = await setUp();
    const ticket = await add({ title: "Write the report" });
    const other = await setUp("Omar");
    await other.add({ title: "Their meeting", scheduledStart: "2027-01-04T15:00:00Z" });

    const out = await suggestForTicket(user.id, ticket.id, NOW);
    expect(out.slots[0]?.start).toBe("2027-01-04T15:00:00.000Z");
  });

  it("stays on or before the due date when there is room", async () => {
    const { user, add } = await setUp();
    const ticket = await add({ title: "Write the report", dueDate: "2027-01-05" });
    const out = await suggestForTicket(user.id, ticket.id, NOW);
    expect(out.slots.map((s) => s.day)).toEqual(["2027-01-04", "2027-01-05"]);
  });

  it("answers through the API, and not for strangers or signed-out people", async () => {
    const { add } = await setUp();
    const ticket = await add({ title: "Write the report" });
    const res = await suggestionsRoute.GET(jsonRequest("GET"), params({ ticketId: ticket.id }));
    expect(res.status).toBe(200);
    const body = (await res.json()) as SuggestionsDto;
    expect(body.slots).toHaveLength(3);
    for (const s of body.slots) expect(new Date(s.start).getTime()).toBeGreaterThan(Date.now());

    await setUp("Stranger");
    const hidden = await suggestionsRoute.GET(jsonRequest("GET"), params({ ticketId: ticket.id }));
    expect(hidden.status).toBe(404);

    session.userId = null;
    const out = await suggestionsRoute.GET(jsonRequest("GET"), params({ ticketId: ticket.id }));
    expect(out.status).toBe(401);
  });
});
