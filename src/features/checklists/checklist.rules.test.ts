import { describe, expect, it } from "vitest";
import { insertAt, isSameSet, move, progress } from "./checklist.rules";

describe("checklist rules (DB-200)", () => {
  it("counts done and total", () => {
    expect(progress([])).toEqual({ done: 0, total: 0 });
    expect(progress([{ done: true }, { done: false }, { done: true }])).toEqual({
      done: 2,
      total: 3,
    });
  });

  it("accepts a reorder only with every item exactly once", () => {
    expect(isSameSet(["a", "b", "c"], ["c", "a", "b"])).toBe(true);
    expect(isSameSet(["a", "b", "c"], ["a", "b"])).toBe(false);
    expect(isSameSet(["a", "b"], ["a", "a"])).toBe(false);
    expect(isSameSet(["a", "b"], ["a", "x"])).toBe(false);
    expect(isSameSet([], [])).toBe(true);
  });

  it("puts a new item at the end, or at its old place on Undo", () => {
    expect(insertAt(3)).toBe(3);
    expect(insertAt(3, 1)).toBe(1);
    expect(insertAt(3, 9)).toBe(3);
  });

  it("moves an item up or down and ignores moves off the ends", () => {
    expect(move(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
    expect(move(["a", "b", "c"], 0, 1)).toEqual(["b", "a", "c"]);
    expect(move(["a", "b"], 0, -1)).toEqual(["a", "b"]);
    expect(move(["a", "b"], 1, 2)).toEqual(["a", "b"]);
  });
});
