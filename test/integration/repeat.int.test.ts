import { afterAll, afterEach, describe, expect, it } from "vitest";
import { cleanUp, jsonRequest, makeUser, params, session } from "./helpers";
import { prisma } from "@/server/db/prisma";
import * as ticketsRoute from "@/app/api/workspaces/[workspaceId]/tickets/route";
import * as ticketRoute from "@/app/api/tickets/[ticketId]/route";
import { ensureDefaultWorkspace } from "@/features/workspaces/workspace.service";
import { dayInZone } from "@/lib/zoned-time";
import type { TicketDetailDto, TicketDto } from "@/features/tickets/ticket.types";

afterEach(async () => {
  session.userId = null;
  await cleanUp();
});
afterAll(async () => {
  await prisma.$disconnect();
});

const ZONE = "America/Chicago";

async function setUp(body: Record<string, unknown>) {
  const user = await makeUser("Asha");
  await prisma.user.update({ where: { id: user.id }, data: { timeZone: ZONE } });
  const workspace = await ensureDefaultWorkspace(user.id);
  session.userId = user.id;
  const res = await ticketsRoute.POST(
    jsonRequest("POST", body),
    params({ workspaceId: workspace.id }),
  );
  expect(res.status).toBe(201);
  return { user, workspace, ticket: (await res.json()) as TicketDto };
}

const patch = (ticketId: string, body: Record<string, unknown>) =>
  ticketRoute.PATCH(jsonRequest("PATCH", body), params({ ticketId }));

const copiesOf = (ticketId: string) => prisma.ticket.findMany({ where: { repeatOfId: ticketId } });

/** A planned start a few days ahead at 9 AM Chicago, so "today" never gets in the way. */
function nineAmIn(days: number): Date {
  const d = new Date(Date.now() + days * 86_400_000);
  const day = dayInZone(d, ZONE);
  // 9 AM Chicago is 15:00 UTC in winter and 14:00 in summer; ask the zone.
  for (const hour of [14, 15]) {
    const at = new Date(`${day}T${String(hour).padStart(2, "0")}:00:00Z`);
    if (
      new Intl.DateTimeFormat("en-US", {
        timeZone: ZONE,
        hour: "numeric",
        hourCycle: "h23",
      }).format(at) === "9"
    )
      return at;
  }
  throw new Error("no 9 AM");
}

describe("repeating tickets (DB-199)", () => {
  it("makes the next copy, planned at the same time, when marked Done", async () => {
    const start = nineAmIn(3);
    const { ticket } = await setUp({
      title: "Stand-up notes",
      priority: "HIGH",
      durationMinutes: 15,
      scheduledStart: start.toISOString(),
      repeat: "DAILY",
    });
    expect(ticket.repeat).toBe("DAILY");

    const res = await patch(ticket.id, { status: "DONE" });
    expect(res.status).toBe(200);

    const [copy] = await copiesOf(ticket.id);
    expect(copy).toBeDefined();
    expect(copy).toMatchObject({
      title: "Stand-up notes",
      priority: "HIGH",
      durationMinutes: 15,
      status: "TODO",
      repeat: "DAILY",
      dueDate: null,
    });
    expect(dayInZone(copy!.scheduledStart!, ZONE)).toBe(dayInZone(nineAmIn(4), ZONE));
    expect(copy!.scheduledStart!.toISOString()).toBe(nineAmIn(4).toISOString());
    expect(copy!.number).toBeGreaterThan(ticket.number);
  });

  it("makes only one copy, even when Done is pressed twice at once or again later", async () => {
    const { ticket } = await setUp({ title: "Weekly report", repeat: "WEEKLY:5" });
    const [a, b] = await Promise.all([
      patch(ticket.id, { status: "DONE" }),
      patch(ticket.id, { status: "DONE" }),
    ]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(await copiesOf(ticket.id)).toHaveLength(1);

    // Reopen and finish again: still one copy.
    await patch(ticket.id, { status: "TODO" });
    await patch(ticket.id, { status: "DONE" });
    expect(await copiesOf(ticket.id)).toHaveLength(1);
  });

  it("gives an undated ticket a due date on its next day", async () => {
    const { ticket } = await setUp({ title: "Water plants", repeat: "WEEKDAYS" });
    await patch(ticket.id, { status: "DONE" });
    const [copy] = await copiesOf(ticket.id);
    expect(copy!.dueDate).not.toBeNull();
    const weekday = copy!.dueDate!.getUTCDay();
    expect(weekday).toBeGreaterThanOrEqual(1);
    expect(weekday).toBeLessThanOrEqual(5);
    expect(copy!.scheduledStart).toBeNull();
  });

  it("stops repeating when the rule is cleared, and records it in the history", async () => {
    const { ticket } = await setUp({ title: "Pay rent", repeat: "MONTHLY:1" });
    await patch(ticket.id, { repeat: null });
    await patch(ticket.id, { status: "DONE" });
    expect(await copiesOf(ticket.id)).toHaveLength(0);

    const detail = (await (
      await ticketRoute.GET(jsonRequest("GET"), params({ ticketId: ticket.id }))
    ).json()) as TicketDetailDto;
    expect(detail.repeat).toBeNull();
    expect(detail.events.map((e) => e.type)).toContain("REPEAT_CHANGED");
  });

  it("rejects a rule it doesn't understand", async () => {
    const { ticket } = await setUp({ title: "Odd" });
    const res = await patch(ticket.id, { repeat: "EVERY_FULL_MOON" });
    expect(res.status).toBe(400);
  });
});
