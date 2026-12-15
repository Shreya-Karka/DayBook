import { describe, expect, it } from "vitest";
import { updateSettingsSchema } from "@/features/settings/settings.schemas";
import { createTranslator } from "next-intl";
import es from "../../messages/es.json";
import { tEn } from "./test-utils";

const tEs = createTranslator({ locale: "es", messages: es });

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

describe("Spanish (DB-163)", () => {
  it("uses Spanish plurals and word order", () => {
    expect(tEs("tickets.noteCount", { count: 1 })).toBe("1 nota");
    expect(tEs("tickets.noteCount", { count: 3 })).toBe("3 notas");
    expect(tEs("warnings.movedTimes", { count: 2 })).toBe("Movido 2 veces");
    expect(tEs("board.hidden", { count: 1 })).toBe("1 ticket está oculto por el filtro.");
    expect(tEs("tickets.toast.added", { key: "DB-7" })).toBe("DB-7 añadido");
  });
});

describe("the Language setting", () => {
  it("takes a language the app has, or null to follow the browser", () => {
    expect(updateSettingsSchema.parse({ locale: "en" })).toEqual({ locale: "en" });
    expect(updateSettingsSchema.parse({ locale: "es" })).toEqual({ locale: "es" });
    expect(updateSettingsSchema.parse({ locale: null })).toEqual({ locale: null });
  });

  it("refuses a language the app doesn't have", () => {
    expect(updateSettingsSchema.safeParse({ locale: "xx" }).success).toBe(false);
  });
});
