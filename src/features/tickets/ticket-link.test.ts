import { describe, expect, it } from "vitest";
import {
  findTicketByKey,
  missingTicketMessage,
  parseTicketParam,
  withTicketParam,
} from "./ticket-link";
import { tEn } from "@/i18n/test-utils";

describe("parseTicketParam", () => {
  it("reads the key from the address", () => {
    expect(parseTicketParam("?ticket=WRK-12")).toBe("WRK-12");
  });

  it("tidies case and spaces", () => {
    expect(parseTicketParam("?ticket=%20wrk-7%20")).toBe("WRK-7");
  });

  it("finds it among other values", () => {
    expect(parseTicketParam("?view=week&ticket=OPS-3")).toBe("OPS-3");
  });

  it("is null with no ticket in the address", () => {
    expect(parseTicketParam("")).toBeNull();
    expect(parseTicketParam("?view=week")).toBeNull();
    expect(parseTicketParam("?ticket=")).toBeNull();
  });

  it("ignores values that aren't ticket keys (edge)", () => {
    for (const bad of [
      "WRK",
      "WRK-",
      "WRK-0",
      "W-1",
      "TOOLONG-1",
      "WRK-1a",
      "<b>-1",
      "WRK-1234567890",
    ]) {
      expect(parseTicketParam(`?ticket=${encodeURIComponent(bad)}`)).toBeNull();
    }
  });
});

describe("withTicketParam", () => {
  const base = "https://daybook.example/app/w1/board";

  it("adds the ticket", () => {
    expect(withTicketParam(base, "WRK-12")).toBe(`${base}?ticket=WRK-12`);
  });

  it("replaces a ticket that is already there", () => {
    expect(withTicketParam(`${base}?ticket=WRK-1`, "WRK-2")).toBe(`${base}?ticket=WRK-2`);
  });

  it("removes it and keeps everything else", () => {
    expect(withTicketParam(`${base}?view=day&ticket=WRK-1#top`, null)).toBe(`${base}?view=day#top`);
  });

  it("leaves an address with no ticket alone when removing (edge)", () => {
    expect(withTicketParam(base, null)).toBe(base);
  });
});

describe("findTicketByKey", () => {
  const tickets = [{ key: "WRK-1" }, { key: "WRK-12" }];

  it("finds the exact key, not one that starts the same", () => {
    expect(findTicketByKey(tickets, "WRK-1")).toBe(tickets[0]);
    expect(findTicketByKey(tickets, "WRK-12")).toBe(tickets[1]);
  });

  it("ignores case", () => {
    expect(findTicketByKey(tickets, "wrk-12")).toBe(tickets[1]);
  });

  it("is undefined when the ticket isn't there", () => {
    expect(findTicketByKey(tickets, "WRK-99")).toBeUndefined();
    expect(findTicketByKey([], "WRK-1")).toBeUndefined();
  });
});

describe("missingTicketMessage", () => {
  it("names the ticket and the likely reasons", () => {
    expect(missingTicketMessage("WRK-9", tEn)).toBe(
      "Couldn't open WRK-9. It may have been deleted, finished more than two weeks ago, or be in another workspace.",
    );
  });
});
