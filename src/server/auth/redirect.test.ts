import { describe, expect, it } from "vitest";
import { safeNextPath } from "./redirect";

describe("safeNextPath", () => {
  it("keeps planner paths", () => {
    expect(safeNextPath("/app")).toBe("/app");
    expect(safeNextPath("/app/ws_123")).toBe("/app/ws_123");
    expect(safeNextPath("/app?view=week")).toBe("/app?view=week");
  });

  it("falls back to /app for anything outside the planner", () => {
    for (const bad of [
      "https://evil.example/app",
      "//evil.example/app",
      "/apple",
      "/api/workspaces",
      "/",
      "",
      "/app\\@evil.example",
      null,
      undefined,
      42,
    ]) {
      expect(safeNextPath(bad)).toBe("/app");
    }
  });
});
