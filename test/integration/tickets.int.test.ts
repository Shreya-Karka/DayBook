import { afterAll, afterEach, describe, expect, it } from "vitest";
import { cleanUp, jsonRequest, makeUser, params, session } from "./helpers";
import { prisma } from "@/server/db/prisma";
import * as ticketsRoute from "@/app/api/workspaces/[workspaceId]/tickets/route";
import * as ticketRoute from "@/app/api/tickets/[ticketId]/route";
import * as restoreRoute from "@/app/api/tickets/[ticketId]/restore/route";
import { ensureDefaultWorkspace } from "@/features/workspaces/workspace.service";
import type { TicketDetailDto, TicketDto } from "@/features/tickets/ticket.types";

afterEach(async () => {
  session.userId = null;
  await cleanUp();
});
afterAll(async () => {
  await prisma.$disconnect();
});

/** Signs a new person in and gives them their default workspace. */
async function signedIn(name: string) {
  const user = await makeUser(name);
  const workspace = await ensureDefaultWorkspace(user.id);
  session.userId = user.id;
  return { user, workspace };
}

async function create(workspaceId: string, body: Record<string, unknown>) {
  const res = await ticketsRoute.POST(jsonRequest("POST", body), params({ workspaceId }));
  return { status: res.status, ticket: (await res.json()) as TicketDto };
}

async function list(workspaceId: string) {
  const res = await ticketsRoute.GET(
    new Request("http://test.local/api?scope=active"),
    params({ workspaceId }),
  );
  return (await res.json()) as TicketDto[];
}

const patch = (ticketId: string, body: Record<string, unknown>) =>
  ticketRoute.PATCH(jsonRequest("PATCH", body), params({ ticketId }));

describe("creating tickets", () => {
  it("creates a ticket with every field and numbers it in the workspace", async () => {
    const { workspace } = await signedIn("Asha");
    const first = await create(workspace.id, {
      title: "  Fix login bug ",
      status: "IN_PROGRESS",
      priority: "URGENT",
      dueDate: "2026-12-20",
      durationMinutes: 90,
    });
    expect(first.status).toBe(201);
    expect(first.ticket).toMatchObject({
      key: "WRK-1",
      title: "Fix login bug",
      status: "IN_PROGRESS",
      priority: "URGENT",
      dueDate: "2026-12-20",
      durationMinutes: 90,
      rescheduleCount: 0,
    });
    const second = await create(workspace.id, { title: "Second" });
    expect(second.ticket).toMatchObject({
      key: "WRK-2",
      status: "TODO",
      priority: "MEDIUM",
      dueDate: null,
      durationMinutes: 60,
    });
    expect((await list(workspace.id)).map((t) => t.key).sort()).toEqual(["WRK-1", "WRK-2"]);
  });

  it("rejects a missing title, a bad urgency and an impossible date with 400", async () => {
    const { workspace } = await signedIn("Asha");
    for (const body of [
      { title: "  " },
      { title: "a", priority: "PANIC" },
      { title: "a", dueDate: "2026-02-30" },
      { title: "a", durationMinutes: 2 },
    ]) {
      const { status } = await create(workspace.id, body);
      expect(status).toBe(400);
    }
    expect(await list(workspace.id)).toEqual([]);
  });
});

describe("editing tickets", () => {
  it("saves each change and records it in the history", async () => {
    const { workspace } = await signedIn("Asha");
    const { ticket } = await create(workspace.id, { title: "Draft" });

    const res = await patch(ticket.id, {
      title: "Final",
      status: "DONE",
      priority: "HIGH",
      dueDate: "2026-12-24",
      durationMinutes: 30,
    });
    expect(res.status).toBe(200);
    const updated = (await res.json()) as TicketDto;
    expect(updated).toMatchObject({
      title: "Final",
      status: "DONE",
      priority: "HIGH",
      dueDate: "2026-12-24",
      durationMinutes: 30,
    });
    expect(updated.completedAt).not.toBeNull();

    const detail = (await (
      await ticketRoute.GET(jsonRequest("GET"), params({ ticketId: ticket.id }))
    ).json()) as TicketDetailDto;
    expect(detail.events.map((e) => e.type).sort()).toEqual(
      [
        "CREATED",
        "DUE_DATE_CHANGED",
        "DURATION_CHANGED",
        "PRIORITY_CHANGED",
        "STATUS_CHANGED",
        "TITLE_CHANGED",
      ].sort(),
    );
  });

  it("undoes an edit by sending the old values back", async () => {
    const { workspace } = await signedIn("Asha");
    const { ticket } = await create(workspace.id, { title: "Keep", priority: "LOW" });
    await patch(ticket.id, { priority: "URGENT" });
    const undone = (await (await patch(ticket.id, { priority: "LOW" })).json()) as TicketDto;
    expect(undone.priority).toBe("LOW");
  });

  it("refuses fields a client must not set", async () => {
    const { workspace } = await signedIn("Asha");
    const { ticket } = await create(workspace.id, { title: "x" });
    expect((await patch(ticket.id, { rescheduleCount: 0 })).status).toBe(400);
    expect((await patch(ticket.id, {})).status).toBe(400);
  });
});

describe("moved count and history (DB-24)", () => {
  it("counts only moves to a later day, in the person's time zone, and lists history newest first", async () => {
    const { user, workspace } = await signedIn("Asha");
    await prisma.user.update({ where: { id: user.id }, data: { timeZone: "America/Chicago" } });
    const { ticket } = await create(workspace.id, {
      title: "Plan launch",
      scheduledStart: "2026-12-15T15:00:00Z", // 9:00 in Chicago
    });

    const later = async (scheduledStart: string) =>
      ((await (await patch(ticket.id, { scheduledStart })).json()) as TicketDto).rescheduleCount;

    expect(await later("2026-12-16T04:00:00Z")).toBe(0); // 22:00 the same Chicago day
    expect(await later("2026-12-16T15:00:00Z")).toBe(1); // next day
    expect(await later("2026-12-14T15:00:00Z")).toBe(1); // earlier day: not counted

    const detail = (await (
      await ticketRoute.GET(jsonRequest("GET"), params({ ticketId: ticket.id }))
    ).json()) as TicketDetailDto;
    expect(detail.events.filter((e) => e.type === "RESCHEDULED")).toHaveLength(3);
    const times = detail.events.map((e) => e.createdAt);
    expect([...times].sort().reverse()).toEqual(times);
    expect(detail.events.at(-1)?.type).toBe("CREATED");
  });
});

describe("calendar changes (DB-35)", () => {
  it("planning from the side list and changing the length are not counted as moves", async () => {
    const { user, workspace } = await signedIn("Asha");
    await prisma.user.update({ where: { id: user.id }, data: { timeZone: "America/Chicago" } });
    const { ticket } = await create(workspace.id, { title: "Write the brief" });

    const planned = (await (
      await patch(ticket.id, { scheduledStart: "2026-12-15T15:00:00Z" })
    ).json()) as TicketDto;
    expect(planned.rescheduleCount).toBe(0);

    const longer = (await (await patch(ticket.id, { durationMinutes: 90 })).json()) as TicketDto;
    expect(longer.durationMinutes).toBe(90);
    expect(longer.rescheduleCount).toBe(0);

    // Dropped on Thursday: a later day, so it counts.
    const moved = (await (
      await patch(ticket.id, { scheduledStart: "2026-12-17T16:00:00Z" })
    ).json()) as TicketDto;
    expect(moved.rescheduleCount).toBe(1);
  });
});

describe("deleting tickets", () => {
  it("hides a deleted ticket and brings it back with undo", async () => {
    const { workspace } = await signedIn("Asha");
    const { ticket } = await create(workspace.id, { title: "Oops" });

    const del = await ticketRoute.DELETE(jsonRequest("DELETE"), params({ ticketId: ticket.id }));
    expect(del.status).toBe(204);
    expect(await list(workspace.id)).toEqual([]);
    const gone = await ticketRoute.GET(jsonRequest("GET"), params({ ticketId: ticket.id }));
    expect(gone.status).toBe(404);
    expect((await patch(ticket.id, { title: "edit" })).status).toBe(404);

    const restored = await restoreRoute.POST(jsonRequest("POST"), params({ ticketId: ticket.id }));
    expect(restored.status).toBe(200);
    expect(await restored.json()).toMatchObject({ id: ticket.id, title: "Oops" });
    expect((await list(workspace.id)).map((t) => t.id)).toEqual([ticket.id]);
  });

  it("removes tickets for good once the undo window has passed", async () => {
    const { workspace } = await signedIn("Asha");
    const old = await create(workspace.id, { title: "Old" });
    const fresh = await create(workspace.id, { title: "Fresh" });
    await prisma.ticket.update({
      where: { id: old.ticket.id },
      data: { deletedAt: new Date(Date.now() - 2 * 86_400_000) },
    });

    await ticketRoute.DELETE(jsonRequest("DELETE"), params({ ticketId: fresh.ticket.id }));

    expect(await prisma.ticket.findUnique({ where: { id: old.ticket.id } })).toBeNull();
    const restore = await restoreRoute.POST(
      jsonRequest("POST"),
      params({ ticketId: old.ticket.id }),
    );
    expect(restore.status).toBe(404);
  });

  it("can't restore a ticket that isn't deleted", async () => {
    const { workspace } = await signedIn("Asha");
    const { ticket } = await create(workspace.id, { title: "Here" });
    const res = await restoreRoute.POST(jsonRequest("POST"), params({ ticketId: ticket.id }));
    expect(res.status).toBe(404);
  });
});

describe("other people's tickets", () => {
  it("answers 404 to every read and change, and changes nothing", async () => {
    const { workspace } = await signedIn("Asha");
    const { ticket } = await create(workspace.id, { title: "Private" });

    await signedIn("Ben");
    const responses = await Promise.all([
      ticketRoute.GET(jsonRequest("GET"), params({ ticketId: ticket.id })),
      patch(ticket.id, { title: "Hacked" }),
      ticketRoute.DELETE(jsonRequest("DELETE"), params({ ticketId: ticket.id })),
      restoreRoute.POST(jsonRequest("POST"), params({ ticketId: ticket.id })),
      ticketsRoute.GET(new Request("http://test.local/api"), params({ workspaceId: workspace.id })),
      ticketsRoute.POST(
        jsonRequest("POST", { title: "Sneaky" }),
        params({ workspaceId: workspace.id }),
      ),
    ]);
    for (const res of responses) expect(res.status).toBe(404);

    const stored = await prisma.ticket.findMany({ where: { workspaceId: workspace.id } });
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ title: "Private", deletedAt: null });
  });
});
