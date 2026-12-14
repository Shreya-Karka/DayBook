import { describe, expect, it } from "vitest";
import { createWorkspaceSchema, deriveWorkspaceKey, pickFreeKey } from "./workspace.schemas";

describe("deriveWorkspaceKey", () => {
  it.each([
    ["Client work", "CW"],
    ["Job search", "JS"],
    ["Marketing", "MAR"],
    ["x", "WRK"],
    ["123", "WRK"],
  ])("%s -> %s", (name, key) => {
    expect(deriveWorkspaceKey(name)).toBe(key);
  });
});

describe("pickFreeKey", () => {
  it("keeps the key when it is free", () => {
    expect(pickFreeKey("OPS", ["WRK"])).toBe("OPS");
  });
  it("adds a letter when the key is taken", () => {
    expect(pickFreeKey("WRK", ["WRK"])).toBe("WRKA");
    expect(pickFreeKey("WRK", ["WRK", "WRKA"])).toBe("WRKB");
  });
  it("stays within 5 letters", () => {
    expect(pickFreeKey("ABCDE", ["ABCDE"])).toBe("ABCDA");
  });
});

describe("createWorkspaceSchema", () => {
  it("upper-cases the key", () => {
    expect(createWorkspaceSchema.parse({ name: "Ops", key: "ops" }).key).toBe("OPS");
  });
  it("rejects an empty name and a bad key", () => {
    expect(createWorkspaceSchema.safeParse({ name: "  " }).success).toBe(false);
    expect(createWorkspaceSchema.safeParse({ name: "Ops", key: "O1" }).success).toBe(false);
  });
});
