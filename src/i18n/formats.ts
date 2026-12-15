/**
 * How dates, times and lengths of time are written for each person (DB-162).
 *
 * The words come from the language files; the shape of a date or a time
 * comes from Intl, using the person's region. A person in the UK reading the
 * app in English sees "15 Dec" and "14:30"; in the US, "Dec 15" and "2:30 PM".
 * Settings can override the clock and the first day of the week.
 *
 * Everything here is a pure function, so it works the same on the server and
 * in the browser and is easy to test.
 */

export const CLOCKS = ["12", "24"] as const;
export type Clock = (typeof CLOCKS)[number];

/** 0 = Sunday, 1 = Monday, the same numbers as Date.getDay(). */
export const WEEK_STARTS = [0, 1] as const;
export type WeekStart = (typeof WEEK_STARTS)[number];

export const isClock = (v: unknown): v is Clock =>
  typeof v === "string" && (CLOCKS as readonly string[]).includes(v);
export const isWeekStart = (v: unknown): v is WeekStart =>
  typeof v === "number" && (WEEK_STARTS as readonly number[]).includes(v);

/** What every screen needs to write a date or a time. */
export interface Formats {
  /**
   * A BCP 47 tag for Intl, like "en-GB" or "en-US-u-hc-h23". The clock
   * choice rides along as the "hc" extension, so every
   * `new Intl.DateTimeFormat(formats.locale, …)` follows it with no extra code.
   */
  locale: string;
  weekStart: WeekStart;
}

/**
 * The region to format with: the browser's first language that matches the
 * app's language ("en-GB" when the app is in English), or the app's language
 * alone. Never a region from another language, so Spanish words never sit
 * next to an English date.
 */
export function formatLocale(appLocale: string, acceptLanguage: string | null): string {
  for (const part of (acceptLanguage ?? "").split(",")) {
    const tag = part.split(";")[0]?.trim();
    if (!tag || tag === "*") continue;
    try {
      const canonical = Intl.getCanonicalLocales(tag)[0];
      if (canonical && canonical.split("-")[0]?.toLowerCase() === appLocale) return canonical;
    } catch {
      // A malformed tag in the header; skip it.
    }
  }
  return appLocale;
}

/**
 * Regions whose weeks start on Sunday. Used where the browser can't say
 * (Intl.Locale's week info is not in every browser yet).
 */
const SUNDAY_REGIONS = new Set([
  "US",
  "CA",
  "MX",
  "BR",
  "JP",
  "KR",
  "IL",
  "PH",
  "ZA",
  "IN",
  "HK",
  "TW",
  "SA",
  "PE",
  "CO",
]);

type WithWeekInfo = Intl.Locale & {
  getWeekInfo?: () => { firstDay: number };
  weekInfo?: { firstDay: number };
};

/** The first day of the week where this locale's region is. Saturday starts count as Sunday. */
export function regionWeekStart(locale: string): WeekStart {
  try {
    const loc = new Intl.Locale(locale) as WithWeekInfo;
    const info = loc.getWeekInfo?.() ?? loc.weekInfo;
    if (info) return info.firstDay === 1 ? 1 : 0; // Intl: 1 = Monday ... 7 = Sunday
    const region = loc.maximize().region;
    return region && SUNDAY_REGIONS.has(region) ? 0 : 1;
  } catch {
    return 1;
  }
}

/** Builds the Formats for a region and the person's saved choices (null = follow the region). */
export function resolveFormats(
  regionLocale: string,
  choices: { clock?: Clock | null; weekStart?: WeekStart | null } = {},
): Formats {
  let locale = regionLocale;
  if (choices.clock) {
    try {
      locale = new Intl.Locale(regionLocale, {
        hourCycle: choices.clock === "12" ? "h12" : "h23",
      }).toString();
    } catch {
      // Keep the region's own clock.
    }
  }
  return { locale, weekStart: choices.weekStart ?? regionWeekStart(regionLocale) };
}

/** Whether this locale writes times with AM and PM. */
export function usesTwelveHours(locale: string): boolean {
  const cycle = new Intl.DateTimeFormat(locale, { hour: "numeric" }).resolvedOptions().hourCycle;
  return cycle === "h12" || cycle === "h11";
}

/**
 * A length of time in the person's language: 90 -> "1h 30m" in English,
 * "1 Std., 30 Min." in German. Uses Intl.DurationFormat where the browser has
 * it, and Intl.NumberFormat units otherwise.
 */
export function formatDuration(minutes: number, locale?: string): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const DurationFormat = (Intl as unknown as { DurationFormat?: DurationFormatCtor })
    .DurationFormat;
  if (DurationFormat) {
    try {
      const text = new DurationFormat(locale, { style: "narrow" }).format(
        hours === 0 ? { minutes: mins } : mins === 0 ? { hours } : { hours, minutes: mins },
      );
      // DurationFormat leaves out zero units, so 0 minutes comes back empty
      // (DB-257). Use the plain units below for that case.
      if (text.trim()) return text;
    } catch {
      // Fall through to the units below.
    }
  }
  const unit = (value: number, u: "hour" | "minute") =>
    new Intl.NumberFormat(locale, { style: "unit", unit: u, unitDisplay: "narrow" }).format(value);
  if (hours === 0) return unit(mins, "minute");
  return mins === 0 ? unit(hours, "hour") : `${unit(hours, "hour")} ${unit(mins, "minute")}`;
}

type DurationFormatCtor = new (
  locale: string | undefined,
  options: { style: "narrow" },
) => { format(d: { hours?: number; minutes?: number }): string };
