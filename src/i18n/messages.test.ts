import { describe, expect, it } from "vitest";
import { updateSettingsSchema } from "@/features/settings/settings.schemas";
import { tEn } from "./test-utils";

describe("plurals come from the message files", () => {
  it("says one or many the right way", () => {
    expect(tEn("tickets.noteCount", { count: 1 })).toBe("1 note");
    expect(tEn("tickets.noteCount", { count: 3 })).toBe("3 notes");
    expect(tEn("board.hidden", { count: 1 })).toBe("1 ticket is hidden by the filter.");
    expect(tEn("board.hidden", { count: 2 })).toBe("2 tickets are hidden by the filter.");
    expect(tEn("scheduling.plan.button", { count: 1 })).toBe("Plan 1 ticket");
    expect(tEn("scheduling.plan.button", { count: 4 })).toBe("Plan 4 tickets");
  });

  it("fills in names and numbers", () => {
    expect(tEn("tickets.toast.added", { key: "DB-7" })).toBe("Added DB-7");
    expect(tEn("calendar.nowLong", { key: "DB-7", count: 90 })).toBe("DB-7 is now 90 minutes long");
  });
});

describe("the Language setting", () => {
  it("takes a language the app has, or null to follow the browser", () => {
    expect(updateSettingsSchema.parse({ locale: "en" })).toEqual({ locale: "en" });
    expect(updateSettingsSchema.parse({ locale: null })).toEqual({ locale: null });
  });

  it("refuses a language the app doesn't have", () => {
    expect(updateSettingsSchema.safeParse({ locale: "xx" }).success).toBe(false);
  });
});
