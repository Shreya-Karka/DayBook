import { describe, expect, it } from "vitest";
import { healthReport, healthStatus, withinTime } from "./health";
import pkg from "../../../package.json";

describe("health report (DB-41)", () => {
  it("is ok when the database answers", () => {
    const report = healthReport(true, {
      VERCEL_ENV: "preview",
      VERCEL_GIT_COMMIT_SHA: "abcdef1234",
    });
    expect(report).toEqual({
      ok: true,
      app: "up",
      database: "up",
      version: pkg.version,
      environment: "preview",
      commit: "abcdef1",
    });
    expect(healthStatus(report)).toBe(200);
  });

  it("answers 503 when the database is down", () => {
    const report = healthReport(false, {});
    expect(report).toMatchObject({ ok: false, app: "up", database: "down", environment: "local" });
    expect(report.commit).toBeNull();
    expect(healthStatus(report)).toBe(503);
  });

  it("never includes anything secret", () => {
    const text = JSON.stringify(
      healthReport(true, {
        DATABASE_URL: "postgres://user:secret@host/db",
        VERCEL_ENV: "production",
      }),
    );
    expect(text).not.toContain("secret");
    expect(text).not.toContain("postgres");
  });
});

describe("checks with a time limit", () => {
  it("is true when the check finishes in time", async () => {
    expect(await withinTime(async () => 1, 100)).toBe(true);
  });

  it("is false when the check fails", async () => {
    expect(await withinTime(() => Promise.reject(new Error("down")), 100)).toBe(false);
  });

  it("is false when the check takes too long", async () => {
    expect(await withinTime(() => new Promise(() => {}), 10)).toBe(false);
  });
});
