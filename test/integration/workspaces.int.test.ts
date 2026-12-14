import { afterAll, afterEach, describe, expect, it } from "vitest";
import { cleanUp, jsonRequest, makeUser, params, session } from "./helpers";
import { prisma } from "@/server/db/prisma";
import * as workspacesRoute from "@/app/api/workspaces/route";
import * as ticketsRoute from "@/app/api/workspaces/[workspaceId]/tickets/route";
import * as ticketRoute from "@/app/api/tickets/[ticketId]/route";
import * as notesRoute from "@/app/api/tickets/[ticketId]/notes/route";
import { ensureDefaultWorkspace, listWorkspaces } from "@/features/workspaces/workspace.service";

afterEach(async () => {
  session.userId = null;
  await cleanUp();
});
afterAll(async () => {
  await prisma.$disconnect();
});

describe("signed out", () => {
  it("gets 401 from every workspace and ticket route", async () => {
    const responses = await Promise.all([
      workspacesRoute.GET(jsonRequest("GET"), undefined as never),
      workspacesRoute.POST(jsonRequest("POST", { name: "Ops" }), undefined as never),
      ticketsRoute.GET(jsonRequest("GET"), params({ workspaceId: "x" })),
      ticketRoute.GET(jsonRequest("GET"), params({ ticketId: "x" })),
    ]);
    for (const res of responses) {
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({
        error: { code: "unauthorized", message: "Sign in to continue." },
      });
    }
  });
});

describe("listing and creating workspaces", () => {
  it("lists only my own workspaces", async () => {
    const asha = await makeUser("Asha");
    const ben = await makeUser("Ben");
    await ensureDefaultWorkspace(asha.id);
    await ensureDefaultWorkspace(ben.id);

    session.userId = asha.id;
    const res = await workspacesRoute.GET(jsonRequest("GET"), undefined as never);
    const list = await res.json();
    expect(res.status).toBe(200);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ name: "My work", key: "WRK", role: "OWNER" });
  });

  it("creates a workspace and makes me its owner", async () => {
    const asha = await makeUser("Asha");
    session.userId = asha.id;
    const res = await workspacesRoute.POST(
      jsonRequest("POST", { name: "Client work" }),
      undefined as never,
    );
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ name: "Client work", key: "CW", role: "OWNER" });
  });

  it("gives a made-up key a letter when I already use it", async () => {
    const asha = await makeUser("Asha");
    session.userId = asha.id;
    await ensureDefaultWorkspace(asha.id);
    const res = await workspacesRoute.POST(
      jsonRequest("POST", { name: "Wrk" }),
      undefined as never,
    );
    expect(await res.json()).toMatchObject({ key: "WRKA" });
    const again = await workspacesRoute.POST(
      jsonRequest("POST", { name: "Wrk" }),
      undefined as never,
    );
    expect(await again.json()).toMatchObject({ key: "WRKB" });
  });

  it("refuses a typed key I already use, with 409", async () => {
    const asha = await makeUser("Asha");
    session.userId = asha.id;
    await ensureDefaultWorkspace(asha.id);
    const res = await workspacesRoute.POST(
      jsonRequest("POST", { name: "Other", key: "wrk" }),
      undefined as never,
    );
    expect(res.status).toBe(409);
  });

  it("lets two people use the same key", async () => {
    const asha = await makeUser("Asha");
    const ben = await makeUser("Ben");
    expect((await ensureDefaultWorkspace(asha.id)).key).toBe("WRK");
    expect((await ensureDefaultWorkspace(ben.id)).key).toBe("WRK");
  });

  it("rejects a bad body with 400", async () => {
    const asha = await makeUser("Asha");
    session.userId = asha.id;
    const empty = await workspacesRoute.POST(jsonRequest("POST", { name: "" }), undefined as never);
    expect(empty.status).toBe(400);
    const notJson = await workspacesRoute.POST(
      new Request("http://test.local/api", { method: "POST", body: "{oops" }),
      undefined as never,
    );
    expect(notJson.status).toBe(400);
  });

  it("creates only one default workspace when asked many times at once", async () => {
    const asha = await makeUser("Asha");
    await Promise.all(Array.from({ length: 8 }, () => ensureDefaultWorkspace(asha.id)));
    expect(await listWorkspaces(asha.id)).toHaveLength(1);
  });
});

describe("someone else's data", () => {
  async function ashaWithTicket() {
    const asha = await makeUser("Asha");
    const ws = await ensureDefaultWorkspace(asha.id);
    session.userId = asha.id;
    const res = await ticketsRoute.POST(
      jsonRequest("POST", { title: "Write the launch plan" }),
      params({ workspaceId: ws.id }),
    );
    expect(res.status).toBe(201);
    const ticket = await res.json();
    return { asha, ws, ticket };
  }

  it("answers 404, never 403, for another person's workspace", async () => {
    const { ws } = await ashaWithTicket();
    const ben = await makeUser("Ben");
    session.userId = ben.id;

    const list = await ticketsRoute.GET(
      new Request("http://test.local/api?scope=active"),
      params({ workspaceId: ws.id }),
    );
    expect(list.status).toBe(404);
    const create = await ticketsRoute.POST(
      jsonRequest("POST", { title: "Sneaky" }),
      params({ workspaceId: ws.id }),
    );
    expect(create.status).toBe(404);
  });

  it("answers 404 for another person's ticket, and changes nothing", async () => {
    const { ticket } = await ashaWithTicket();
    const ben = await makeUser("Ben");
    session.userId = ben.id;
    const id = params({ ticketId: ticket.id });

    expect((await ticketRoute.GET(jsonRequest("GET"), id)).status).toBe(404);
    expect((await ticketRoute.PATCH(jsonRequest("PATCH", { title: "Mine now" }), id)).status).toBe(
      404,
    );
    expect((await notesRoute.POST(jsonRequest("POST", { body: "hi" }), id)).status).toBe(404);
    expect((await ticketRoute.DELETE(jsonRequest("DELETE"), id)).status).toBe(404);

    const stored = await prisma.ticket.findUniqueOrThrow({ where: { id: ticket.id } });
    expect(stored.title).toBe("Write the launch plan");
    expect(await prisma.note.count({ where: { ticketId: ticket.id } })).toBe(0);
  });

  it("still lets the owner read their ticket", async () => {
    const { ticket } = await ashaWithTicket();
    const res = await ticketRoute.GET(jsonRequest("GET"), params({ ticketId: ticket.id }));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ title: "Write the launch plan" });
  });
});
