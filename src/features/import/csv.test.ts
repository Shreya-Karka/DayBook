import { describe, expect, it } from "vitest";
import { parseCsv } from "./csv";

describe("parseCsv", () => {
  it("splits plain cells and rows", () => {
    expect(parseCsv("a,b\nc,d")).toEqual([
      ["a", "b"],
      ["c", "d"],
    ]);
  });

  it("keeps commas, quotes and line breaks inside quoted cells", () => {
    expect(parseCsv('key,text\nDB-1,"one, ""two""\nthree"\r\n')).toEqual([
      ["key", "text"],
      ["DB-1", 'one, "two"\nthree'],
    ]);
  });

  it("skips a byte order mark and blank lines, and keeps empty cells", () => {
    expect(parseCsv("﻿a,b\r\n\r\n,x\n")).toEqual([
      ["a", "b"],
      ["", "x"],
    ]);
  });

  it("gives up on a quote that is never closed", () => {
    expect(parseCsv('a,b\n"open,c')).toBeNull();
  });
});
