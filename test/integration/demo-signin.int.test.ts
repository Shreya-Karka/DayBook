import { afterAll, beforeEach, describe, expect, it } from "vitest";
import "./helpers";
import { prisma } from "@/server/db/prisma";
import { DEMO_EMAIL, DEMO_SESSION_MS, startDemoSession } from "@/server/auth/demo";

const preview = { DEMO_SIGNIN: "true", VERCEL_ENV: "preview" };

async function removeDemo() {
  await prisma.workspace.deleteMany({
    where: { members: { some: { user: { email: DEMO_EMAIL } } } },
  });
  await prisma.user.deleteMany({ where: { email: DEMO_EMAIL } });
}
beforeEach(removeDemo);
afterAll(async () => {
  await removeDemo();
  await prisma.$disconnect();
});

describe("demo sign-in (DB-46)", () => {
  it("does nothing in production, even with the setting on", async () => {
    const res = await startDemoSession({ DEMO_SIGNIN: "true", VERCEL_ENV: "production" });
    expect(res).toBeNull();
    expect(await prisma.user.count({ where: { email: DEMO_EMAIL } })).toBe(0);
  });

  it("does nothing when the setting is missing", async () => {
    expect(await startDemoSession({ VERCEL_ENV: "preview" })).toBeNull();
    expect(await prisma.user.count({ where: { email: DEMO_EMAIL } })).toBe(0);
  });

  it("signs in as one shared demo person with sample work, in the test env", async () => {
    const now = new Date("2027-01-04T15:00:00Z");
    const first = await startDemoSession(preview, prisma, now);
    expect(first).not.toBeNull();
    expect(first!.expires.getTime()).toBe(now.getTime() + DEMO_SESSION_MS);

    const session = await prisma.session.findUnique({
      where: { sessionToken: first!.sessionToken },
      include: { user: true },
    });
    expect(session?.user.email).toBe(DEMO_EMAIL);
    expect(await prisma.ticket.count({ where: { workspaceId: first!.workspaceId } })).toBe(3);

    // A second visitor gets a new session for the same person, and no new samples.
    const second = await startDemoSession(preview, prisma, now);
    expect(second!.sessionToken).not.toBe(first!.sessionToken);
    expect(second!.workspaceId).toBe(first!.workspaceId);
    expect(await prisma.user.count({ where: { email: DEMO_EMAIL } })).toBe(1);
    expect(await prisma.ticket.count({ where: { workspaceId: first!.workspaceId } })).toBe(3);
  });

  it("adds the samples once when two visitors start the demo at the same moment", async () => {
    const results = await Promise.all([
      startDemoSession(preview),
      startDemoSession(preview),
      startDemoSession(preview),
    ]);
    const workspaceIds = new Set(results.map((r) => r!.workspaceId));
    expect(workspaceIds.size).toBe(1);
    const [workspaceId] = [...workspaceIds];
    expect(await prisma.ticket.count({ where: { workspaceId } })).toBe(3);
    expect(await prisma.user.count({ where: { email: DEMO_EMAIL } })).toBe(1);
  });
});
