import { describe, expect, it } from "vitest";
import { splitLinks } from "./linkify";

describe("splitLinks", () => {
  it("leaves plain text alone", () => {
    expect(splitLinks("call Sam\nthen email")).toEqual([
      { kind: "text", text: "call Sam\nthen email" },
    ]);
  });

  it("turns web addresses into links and keeps sentence punctuation outside", () => {
    expect(splitLinks("See https://example.com/a?b=1. Then http://x.io, ok")).toEqual([
      { kind: "text", text: "See " },
      { kind: "link", text: "https://example.com/a?b=1", href: "https://example.com/a?b=1" },
      { kind: "text", text: ". Then " },
      { kind: "link", text: "http://x.io", href: "http://x.io" },
      { kind: "text", text: ", ok" },
    ]);
  });

  it("keeps a bracket that is part of the address", () => {
    const url = "https://en.wikipedia.org/wiki/Foo_(bar)";
    expect(splitLinks(`(${url})`)[1]).toEqual({ kind: "link", text: url, href: url });
  });

  it("never links other schemes", () => {
    expect(splitLinks("javascript:alert(1) ftp://x")).toEqual([
      { kind: "text", text: "javascript:alert(1) ftp://x" },
    ]);
  });
});
