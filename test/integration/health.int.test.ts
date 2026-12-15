import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/server/db/prisma";
import * as healthRoute from "@/app/api/health/route";

afterAll(async () => {
  await prisma.$disconnect();
});

describe("health check (DB-41)", () => {
  it("reaches the real database", async () => {
    const res = await healthRoute.GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toMatchObject({ ok: true, app: "up", database: "up" });
  });
});
