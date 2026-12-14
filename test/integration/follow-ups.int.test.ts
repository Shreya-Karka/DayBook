import { afterAll, afterEach, describe, expect, it } from "vitest";
import { cleanUp, jsonRequest, makeUser, params, session } from "./helpers";
import { prisma } from "@/server/db/prisma";
import * as ticketsRoute from "@/app/api/workspaces/[workspaceId]/tickets/route";
import * as ticketRoute from "@/app/api/tickets/[ticketId]/route";
import * as followUpsRoute from "@/app/api/tickets/[ticketId]/follow-ups/route";
import { ensureDefaultWorkspace } from "@/features/workspaces/workspace.service";
import type { TicketDetailDto, TicketDto } from "@/features/tickets/ticket.types";

afterEach(async () => {
  session.userId = null;
  await cleanUp();
});
afterAll(async () => {
  await prisma.$disconnect();
});

async function setUp(name = "Asha") {
  const user = await makeUser(name);
  const workspace = await ensureDefaultWorkspace(user.id);
  session.userId = user.id;
  const res = await ticketsRoute.POST(
    jsonRequest("POST", { title: "Ship pricing page", priority: "URGENT" }),
    params({ workspaceId: workspace.id }),
  );
  const ticket = (await res.json()) as TicketDto;
  return { user, workspace, ticket };
}

const addFollowUp = (ticketId: string, body: Record<string, unknown>) =>
  followUpsRoute.POST(jsonRequest("POST", body), params({ ticketId }));
const detail = async (ticketId: string) =>
  (await (
    await ticketRoute.GET(jsonRequest("GET"), params({ ticketId }))
  ).json()) as TicketDetailDto;

describe("follow-up tickets (DB-26)", () => {
  it("links both ways, copies the urgency and keeps its own due date", async () => {
    const { workspace, ticket } = await setUp();
    const res = await addFollowUp(ticket.id, { title: "Check sign-ups", dueDate: "2027-01-08" });
    expect(res.status).toBe(201);
    const followUp = (await res.json()) as TicketDto;
    expect(followUp).toMatchObject({
      priority: "URGENT",
      dueDate: "2027-01-08",
      parentId: ticket.id,
    });
    expect(followUp.key).not.toBe(ticket.key);

    const parent = await detail(ticket.id);
    expect(parent.followUps.map((f) => f.id)).toEqual([followUp.id]);
    expect(parent.parent).toBeNull();

    const child = await detail(followUp.id);
    expect(child.parent).toMatchObject({
      id: ticket.id,
      key: ticket.key,
      title: "Ship pricing page",
    });

    // The list shows the count and how many are done.
    await ticketRoute.PATCH(
      jsonRequest("PATCH", { status: "DONE" }),
      params({ ticketId: followUp.id }),
    );
    const list = (await (
      await ticketsRoute.GET(jsonRequest("GET"), params({ workspaceId: workspace.id }))
    ).json()) as TicketDto[];
    expect(list.find((t) => t.id === ticket.id)).toMatchObject({
      followUpCount: 1,
      followUpDoneCount: 1,
    });
  });

  it("uses a chosen urgency instead of copying", async () => {
    const { ticket } = await setUp();
    const followUp = (await (
      await addFollowUp(ticket.id, { title: "Tidy copy", priority: "LOW" })
    ).json()) as TicketDto;
    expect(followUp.priority).toBe("LOW");
  });

  it("hides a deleted parent and a deleted follow-up", async () => {
    const { ticket } = await setUp();
    const followUp = (await (
      await addFollowUp(ticket.id, { title: "Next step" })
    ).json()) as TicketDto;
    const other = (await (
      await addFollowUp(ticket.id, { title: "Dropped idea" })
    ).json()) as TicketDto;

    await ticketRoute.DELETE(jsonRequest("DELETE"), params({ ticketId: other.id }));
    expect((await detail(ticket.id)).followUps.map((f) => f.id)).toEqual([followUp.id]);

    await ticketRoute.DELETE(jsonRequest("DELETE"), params({ ticketId: ticket.id }));
    expect((await detail(followUp.id)).parent).toBeNull();
    // A deleted ticket can't get new follow-ups.
    expect((await addFollowUp(ticket.id, { title: "Too late" })).status).toBe(404);
  });

  it("rejects bad input and someone else's ticket", async () => {
    const { ticket } = await setUp();
    expect((await addFollowUp(ticket.id, { title: "" })).status).toBe(400);
    expect((await addFollowUp(ticket.id, { title: "x", parentId: "elsewhere" })).status).toBe(400);

    await setUp("Ravi");
    expect((await addFollowUp(ticket.id, { title: "Sneaky" })).status).toBe(404);
    session.userId = null;
    expect((await addFollowUp(ticket.id, { title: "Signed out" })).status).toBe(401);
  });

  it("won't link a ticket to one in another workspace", async () => {
    const { ticket } = await setUp();
    const { workspace: otherSpace } = await setUp("Ravi");
    const res = await ticketsRoute.POST(
      jsonRequest("POST", { title: "Borrowed parent", parentId: ticket.id }),
      params({ workspaceId: otherSpace.id }),
    );
    expect(res.status).toBe(400);
  });
});
