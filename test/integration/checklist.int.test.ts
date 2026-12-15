import { afterAll, afterEach, describe, expect, it } from "vitest";
import { cleanUp, jsonRequest, makeUser, params, session } from "./helpers";
import { prisma } from "@/server/db/prisma";
import * as ticketsRoute from "@/app/api/workspaces/[workspaceId]/tickets/route";
import * as ticketRoute from "@/app/api/tickets/[ticketId]/route";
import * as listRoute from "@/app/api/tickets/[ticketId]/checklist/route";
import * as orderRoute from "@/app/api/tickets/[ticketId]/checklist/order/route";
import * as itemRoute from "@/app/api/checklist-items/[itemId]/route";
import * as followUpRoute from "@/app/api/checklist-items/[itemId]/follow-up/route";
import { ensureDefaultWorkspace } from "@/features/workspaces/workspace.service";
import type { ChecklistItemDto } from "@/features/checklists/checklist.types";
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
    jsonRequest("POST", { title: "Ship the release", priority: "HIGH" }),
    params({ workspaceId: workspace.id }),
  );
  return { user, workspace, ticket: (await res.json()) as TicketDto };
}

const add = (ticketId: string, body: Record<string, unknown>) =>
  listRoute.POST(jsonRequest("POST", body), params({ ticketId }));
const list = async (ticketId: string) =>
  (await (
    await listRoute.GET(jsonRequest("GET"), params({ ticketId }))
  ).json()) as ChecklistItemDto[];
const texts = async (ticketId: string) => (await list(ticketId)).map((i) => i.text);
const addAll = async (ticketId: string, names: string[]) => {
  const out: ChecklistItemDto[] = [];
  for (const text of names)
    out.push((await (await add(ticketId, { text })).json()) as ChecklistItemDto);
  return out;
};

describe("checklists (DB-200)", () => {
  it("adds, ticks, renames and lists items in order", async () => {
    const { ticket, workspace } = await setUp();
    const [a] = await addAll(ticket.id, ["Write notes", "Tag build", "Tell team"]);
    expect(await texts(ticket.id)).toEqual(["Write notes", "Tag build", "Tell team"]);

    const ticked = await itemRoute.PATCH(
      jsonRequest("PATCH", { done: true, text: "Write release notes" }),
      params({ itemId: a!.id }),
    );
    expect(await ticked.json()).toMatchObject({ done: true, text: "Write release notes" });

    // Lists carry the "1/3" count.
    const tickets = (await (
      await ticketsRoute.GET(jsonRequest("GET"), params({ workspaceId: workspace.id }))
    ).json()) as TicketDto[];
    expect(tickets.find((t) => t.id === ticket.id)).toMatchObject({
      checklistDone: 1,
      checklistTotal: 3,
    });
  });

  it("puts an item back at its old place (the Undo after a delete)", async () => {
    const { ticket } = await setUp();
    const [, b] = await addAll(ticket.id, ["One", "Two", "Three"]);
    expect((await itemRoute.DELETE(jsonRequest("DELETE"), params({ itemId: b!.id }))).status).toBe(
      204,
    );
    expect((await list(ticket.id)).map((i) => [i.text, i.position])).toEqual([
      ["One", 0],
      ["Three", 1],
    ]);
    await add(ticket.id, { text: "Two", done: true, position: 1 });
    const back = await list(ticket.id);
    expect(back.map((i) => [i.text, i.position, i.done])).toEqual([
      ["One", 0, false],
      ["Two", 1, true],
      ["Three", 2, false],
    ]);
  });

  it("saves a new order and refuses one from a stale screen", async () => {
    const { ticket } = await setUp();
    const [a, b, c] = await addAll(ticket.id, ["A", "B", "C"]);
    const put = (ids: string[]) =>
      orderRoute.PUT(jsonRequest("PUT", { ids }), params({ ticketId: ticket.id }));

    expect((await put([c!.id, a!.id, b!.id])).status).toBe(200);
    expect(await texts(ticket.id)).toEqual(["C", "A", "B"]);
    expect((await put([a!.id, b!.id])).status).toBe(400);
    expect((await put([a!.id, a!.id, b!.id])).status).toBe(400);
    expect(await texts(ticket.id)).toEqual(["C", "A", "B"]);
  });

  it("stops at 50 items and refuses empty text", async () => {
    const { ticket } = await setUp();
    await prisma.checklistItem.createMany({
      data: Array.from({ length: 50 }, (_, i) => ({
        ticketId: ticket.id,
        text: `Step ${i}`,
        position: i,
      })),
    });
    const res = await add(ticket.id, { text: "One more" });
    expect(res.status).toBe(400);
    expect(await prisma.checklistItem.count({ where: { ticketId: ticket.id } })).toBe(50);
    expect((await add(ticket.id, { text: "   " })).status).toBe(400);
  });

  it("turns an item into a follow-up with the same urgency", async () => {
    const { ticket } = await setUp();
    const [a, b] = await addAll(ticket.id, ["Check the logs", "Email the client"]);
    const res = await followUpRoute.POST(jsonRequest("POST"), params({ itemId: a!.id }));
    expect(res.status).toBe(201);
    const followUp = (await res.json()) as TicketDto;
    expect(followUp).toMatchObject({
      title: "Check the logs",
      priority: "HIGH",
      parentId: ticket.id,
    });
    expect((await list(ticket.id)).map((i) => [i.id, i.position])).toEqual([[b!.id, 0]]);

    const detail = (await (
      await ticketRoute.GET(jsonRequest("GET"), params({ ticketId: ticket.id }))
    ).json()) as TicketDetailDto;
    expect(detail.followUps.map((f) => f.id)).toEqual([followUp.id]);
  });

  it("hides another person's checklist and a deleted ticket's", async () => {
    const { ticket } = await setUp();
    const [a] = await addAll(ticket.id, ["Private step"]);

    await setUp("Ravi");
    expect((await listRoute.GET(jsonRequest("GET"), params({ ticketId: ticket.id }))).status).toBe(
      404,
    );
    expect((await add(ticket.id, { text: "Sneaky" })).status).toBe(404);
    expect(
      (await itemRoute.PATCH(jsonRequest("PATCH", { done: true }), params({ itemId: a!.id })))
        .status,
    ).toBe(404);
    expect((await itemRoute.DELETE(jsonRequest("DELETE"), params({ itemId: a!.id }))).status).toBe(
      404,
    );
    expect((await followUpRoute.POST(jsonRequest("POST"), params({ itemId: a!.id }))).status).toBe(
      404,
    );

    session.userId = null;
    expect((await add(ticket.id, { text: "Signed out" })).status).toBe(401);
  });
});
