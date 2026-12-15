import { describe, expect, it } from "vitest";
import { DEFAULT_LOCALE, LOCALES, pickLocale } from "./config";
import en from "../../messages/en.json";

describe("pickLocale", () => {
  it("uses the saved cookie first", () => {
    expect(pickLocale("en", "fr-FR,fr;q=0.9")).toBe("en");
    expect(pickLocale("es", "en-US")).toBe("es");
  });

  it("ignores a cookie for a language the app does not have", () => {
    expect(pickLocale("xx", null)).toBe(DEFAULT_LOCALE);
  });

  it("falls back to the browser's languages, then English", () => {
    expect(pickLocale(undefined, "en-GB,en;q=0.9")).toBe("en");
    expect(pickLocale(undefined, "zz-ZZ")).toBe("en");
    expect(pickLocale(undefined, null)).toBe("en");
    expect(pickLocale(undefined, "es-MX,es;q=0.9,en;q=0.8")).toBe("es");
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

/** The {names} a message fills in, like ["count", "key"]. Plural branches don't count. */
function placeholders(message: string): string[] {
  return [...message.matchAll(/\{\s*([A-Za-z_]\w*)/g)].map((m) => m[1]!).sort();
}

/** Every key with its message, like ["today.title", "Today"]. */
function entries(obj: object, prefix = ""): [string, string][] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" ? entries(v, `${prefix}${k}.`) : [[`${prefix}${k}`, String(v)]],
  );
}

describe("translations (DB-163)", () => {
  const english = new Map(entries(en));

  for (const locale of LOCALES.filter((l) => l !== "en")) {
    it(`${locale} fills in the same values as English in every message`, async () => {
      const messages = (await import(`../../messages/${locale}.json`)).default;
      const wrong = entries(messages)
        .filter(([key, text]) => {
          const a = [...new Set(placeholders(text))];
          const b = [...new Set(placeholders(english.get(key) ?? ""))];
          return a.join() !== b.join();
        })
        .map(([key]) => key);
      expect(wrong).toEqual([]);
    });

    it(`${locale} keeps the rich-text tags English uses`, async () => {
      const messages = (await import(`../../messages/${locale}.json`)).default;
      const tags = (s: string) => [...s.matchAll(/<\/?(\w+)>/g)].map((m) => m[0]).join();
      const wrong = entries(messages)
        .filter(([key, text]) => tags(text) !== tags(english.get(key) ?? ""))
        .map(([key]) => key);
      expect(wrong).toEqual([]);
    });
  }
});
