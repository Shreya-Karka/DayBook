import { describe, expect, it } from "vitest";
import { formatPreviewDay } from "./preview-day";

describe("formatPreviewDay (DB-232)", () => {
  const tuesday = new Date(2026, 11, 15, 12);
  const friday = new Date(2027, 0, 1, 12);

  it("puts the weekday first in English", () => {
    expect(formatPreviewDay(tuesday, "en")).toBe("Tue 15");
  });

  it("follows the date it is given, not a fixed day", () => {
    expect(formatPreviewDay(friday, "en")).toBe("Fri 1");
  });

  it("uses the visitor's language", () => {
    expect(formatPreviewDay(tuesday, "es")).toBe("mar 15");
  });
});
