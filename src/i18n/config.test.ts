import { describe, expect, it } from "vitest";
import { DEFAULT_LOCALE, LOCALES, pickLocale } from "./config";
import en from "../../messages/en.json";

describe("pickLocale", () => {
  it("uses the saved cookie first", () => {
    expect(pickLocale("en", "fr-FR,fr;q=0.9")).toBe("en");
  });

  it("ignores a cookie for a language the app does not have", () => {
    expect(pickLocale("xx", null)).toBe(DEFAULT_LOCALE);
  });

  it("falls back to the browser's languages, then English", () => {
    expect(pickLocale(undefined, "en-GB,en;q=0.9")).toBe("en");
    expect(pickLocale(undefined, "zz-ZZ")).toBe("en");
    expect(pickLocale(undefined, null)).toBe("en");
  });
});

/** Every key path in a messages file, like "today.title". */
function keys(obj: object, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe("message files", () => {
  const english = keys(en).sort();

  for (const locale of LOCALES) {
    it(`${locale} has exactly the same messages as English`, async () => {
      const messages = (await import(`../../messages/${locale}.json`)).default;
      expect(keys(messages).sort()).toEqual(english);
    });
  }
});
