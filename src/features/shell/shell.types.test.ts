import { describe, expect, it } from "vitest";
import { initialOf, isActivePath, workspaceHref } from "./shell.types";

describe("workspaceHref", () => {
  it("links the home tab to the workspace itself", () => {
    expect(workspaceHref("ws1", "")).toBe("/app/ws1");
  });
  it("links other tabs below the workspace", () => {
    expect(workspaceHref("ws1", "settings")).toBe("/app/ws1/settings");
  });
});

describe("isActivePath", () => {
  it("marks the home tab only on the exact path", () => {
    expect(isActivePath("/app/ws1", "ws1", "")).toBe(true);
    expect(isActivePath("/app/ws1/settings", "ws1", "")).toBe(false);
  });
  it("marks a tab on its own page and pages below it", () => {
    expect(isActivePath("/app/ws1/settings", "ws1", "settings")).toBe(true);
    expect(isActivePath("/app/ws1/settings/hours", "ws1", "settings")).toBe(true);
    expect(isActivePath("/app/ws1/settingsx", "ws1", "settings")).toBe(false);
  });
  it("does not mark a tab of another workspace", () => {
    expect(isActivePath("/app/ws2", "ws1", "")).toBe(false);
  });
});

describe("initialOf", () => {
  it("uses the first letter of the name", () => {
    expect(initialOf({ name: "shreya k", email: null, image: null })).toBe("S");
  });
  it("falls back to the email, then a question mark", () => {
    expect(initialOf({ name: null, email: "dev@example.com", image: null })).toBe("D");
    expect(initialOf({ name: "  ", email: null, image: null })).toBe("?");
    expect(initialOf({ name: null, email: null, image: null })).toBe("?");
  });
});
