import { afterAll, afterEach, describe, expect, it } from "vitest";
import { cleanUp, jsonRequest, makeUser, params, session } from "./helpers";
import { prisma } from "@/server/db/prisma";
import * as ticketsRoute from "@/app/api/workspaces/[workspaceId]/tickets/route";
import * as ticketRoute from "@/app/api/tickets/[ticketId]/route";
import * as planRoute from "@/app/api/workspaces/[workspaceId]/plan/route";
import * as undoRoute from "@/app/api/workspaces/[workspaceId]/plan/undo/route";
import { ensureDefaultWorkspace } from "@/features/workspaces/workspace.service";
import { previewPlan } from "@/features/scheduling/scheduling.service";
import type { PlanPreviewDto, PlanResultDto } from "@/features/scheduling/scheduling.types";
import type { TicketDetailDto, TicketDto } from "@/features/tickets/ticket.types";

afterEach(async () => {
  session.userId = null;
  await cleanUp();
});
afterAll(async () => {
  await prisma.$disconnect();
});

// Monday 4 Jan 2027, 8:00 AM in Chicago.
const NOW = new Date("2027-01-04T14:00:00Z");

async function setUp(name = "Kai") {
  const user = await makeUser(name);
  await prisma.user.update({ where: { id: user.id }, data: { timeZone: "America/Chicago" } });
  const workspace = await ensureDefaultWorkspace(user.id);
  session.userId = user.id;
  const ws = params({ workspaceId: workspace.id });
  const add = async (body: Record<string, unknown>) =>
    (await (await ticketsRoute.POST(jsonRequest("POST", body), ws)).json()) as TicketDto;
  const ticket = async (id: string) =>
    (await (
      await ticketRoute.GET(jsonRequest("GET"), params({ ticketId: id }))
    ).json()) as TicketDetailDto;
  return { user, workspace, ws, add, ticket };
}

const items = (preview: PlanPreviewDto) =>
  preview.placed.map((p) => ({ ticketId: p.ticketId, scheduledStart: p.start }));

describe("plan it for me (DB-31)", () => {
  it("previews urgent work first and lists what doesn't fit, changing nothing", async () => {
    const { user, workspace, add, ticket } = await setUp();
    const low = await add({ title: "Tidy inbox", priority: "LOW", durationMinutes: 30 });
    const urgent = await add({
      title: "Fix checkout bug",
      priority: "URGENT",
      durationMinutes: 120,
    });
    const huge = await add({ title: "Rewrite everything", durationMinutes: 720 });
    await add({ title: "Already planned", scheduledStart: "2027-01-04T15:00:00Z" });

    const preview = await previewPlan(user.id, workspace.id, NOW);
    expect(preview.placed.map((p) => p.ticketId)).toEqual([urgent.id, low.id]);
    // 9 to 10 is taken, so the urgent work starts at 10.
    expect(preview.placed[0]).toMatchObject({
      start: "2027-01-04T16:00:00.000Z",
      end: "2027-01-04T18:00:00.000Z",
      day: "2027-01-04",
      afterDue: false,
    });
    expect(preview.unplaced).toEqual([
      { ticketId: huge.id, key: huge.key, title: huge.title, reason: "too_long" },
    ]);
    expect((await ticket(urgent.id)).scheduledStart).toBeNull();
  });

  it("saves the accepted plan in one go, and one Undo takes it all back", async () => {
    const { user, workspace, ws, add, ticket } = await setUp();
    const a = await add({ title: "Write brief", priority: "HIGH" });
    const b = await add({ title: "Review deck" });
    const plan = { items: items(await previewPlan(user.id, workspace.id, NOW)) };
    expect(plan.items).toHaveLength(2);

    const res = await planRoute.POST(jsonRequest("POST", plan), ws);
    expect(res.status).toBe(200);
    const saved = (await res.json()) as PlanResultDto;
    expect(saved.skipped).toEqual([]);
    expect(saved.tickets.map((t) => t.scheduledStart)).toEqual(
      plan.items.map((i) => i.scheduledStart),
    );
    const detail = await ticket(a.id);
    expect(detail.events[0]).toMatchObject({ type: "SCHEDULED" });

    // Move one ticket by hand; Undo must leave that one alone.
    await ticketRoute.PATCH(
      jsonRequest("PATCH", { scheduledStart: "2027-01-08T20:00:00Z" }),
      params({ ticketId: b.id }),
    );
    const undone = (await (
      await undoRoute.POST(jsonRequest("POST", plan), ws)
    ).json()) as PlanResultDto;
    expect(undone.tickets.map((t) => t.id)).toEqual([a.id]);
    expect(undone.skipped).toEqual([b.id]);
    expect((await ticket(a.id)).scheduledStart).toBeNull();
    expect((await ticket(b.id)).scheduledStart).toBe("2027-01-08T20:00:00.000Z");
  });

  it("skips tickets that changed since the preview", async () => {
    const { user, workspace, ws, add } = await setUp();
    const done = await add({ title: "Finished meanwhile" });
    const fresh = await add({ title: "Still open" });
    const plan = { items: items(await previewPlan(user.id, workspace.id, NOW)) };
    await ticketRoute.PATCH(
      jsonRequest("PATCH", { status: "DONE" }),
      params({ ticketId: done.id }),
    );

    const saved = (await (
      await planRoute.POST(jsonRequest("POST", plan), ws)
    ).json()) as PlanResultDto;
    expect(saved.tickets.map((t) => t.id)).toEqual([fresh.id]);
    expect(saved.skipped).toEqual([done.id]);
  });

  it("won't touch other people's tickets or workspaces", async () => {
    const owner = await setUp("Owner");
    const theirs = await owner.add({ title: "Private work" });
    const stranger = await setUp("Stranger");

    const preview = await planRoute.GET(jsonRequest("GET"), owner.ws);
    expect(preview.status).toBe(404);

    // Even pointing at their ticket from the stranger's own workspace does nothing.
    const sneaky = { items: [{ ticketId: theirs.id, scheduledStart: "2027-01-04T15:00:00Z" }] };
    const res = await planRoute.POST(jsonRequest("POST", sneaky), stranger.ws);
    expect(((await res.json()) as PlanResultDto).skipped).toEqual([theirs.id]);

    session.userId = null;
    expect((await planRoute.GET(jsonRequest("GET"), owner.ws)).status).toBe(401);
  });

  it("rejects an empty plan", async () => {
    const { ws } = await setUp();
    const res = await planRoute.POST(jsonRequest("POST", { items: [] }), ws);
    expect(res.status).toBe(400);
  });
});
