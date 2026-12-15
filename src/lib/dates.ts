/**
 * Small date helpers that work in the browser's local time zone. The app
 * stores instants in UTC (ISO strings); these helpers are only for laying
 * things out on a calendar and talking about "today" the way the user sees it.
 */

export const MINUTE = 60_000;
export const DAY_MS = 86_400_000;

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function addDays(d: Date, days: number): Date {
  // Uses the calendar, not 24h steps, so daylight-saving changes don't shift days.
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, d.getHours(), d.getMinutes());
}

export function addMinutes(d: Date, minutes: number): Date {
  return new Date(d.getTime() + minutes * MINUTE);
}

/** Monday of the week that contains `d`. */
export function startOfWeek(d: Date): Date {
  const day = startOfDay(d);
  const offset = (day.getDay() + 6) % 7; // Monday = 0
  return addDays(day, -offset);
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** Local calendar day as "YYYY-MM-DD". Never use toISOString for this: it is UTC. */
export function toDayKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function fromDayKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

export function minutesOfDay(d: Date): number {
  return d.getHours() * 60 + d.getMinutes();
}

/** The local date `day` at `minutes` after midnight. */
export function atMinutes(day: Date, minutes: number): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, minutes);
}

/** Rounds up to the next multiple of `step` minutes (10:07 -> 10:15). */
export function roundUpToStep(d: Date, step: number): Date {
  const ms = step * MINUTE;
  return new Date(Math.ceil(d.getTime() / ms) * ms);
}

/*
 * Formatters take the person's format locale (DB-162), from useFormats() in
 * components. Without one they fall back to the browser's own locale.
 * Intl formatters are cached per locale, because building one is slow.
 */
const cache = new Map<string, Intl.DateTimeFormat>();
function fmt(locale: string | undefined, options: Intl.DateTimeFormatOptions) {
  const key = `${locale ?? ""}|${JSON.stringify(options)}`;
  let f = cache.get(key);
  if (!f) cache.set(key, (f = new Intl.DateTimeFormat(locale, options)));
  return f;
}

/** "2:30 PM", or "14:30" with a 24-hour clock. */
export const formatTime = (d: Date, locale?: string) =>
  fmt(locale, { hour: "numeric", minute: "2-digit" }).format(d);
/** "Tue, Dec 15" in the US, "Tue 15 Dec" in the UK. */
export const formatDay = (d: Date, locale?: string) =>
  fmt(locale, { weekday: "short", month: "short", day: "numeric" }).format(d);
export const formatWeekday = (d: Date, locale?: string) =>
  fmt(locale, { weekday: "short" }).format(d);
export const formatMonth = (d: Date, locale?: string) =>
  fmt(locale, { month: "long", year: "numeric" }).format(d);

/** 90 -> "1h 30m", 45 -> "45m", 120 -> "2h", in the person's language. */
export { formatDuration } from "@/i18n/formats";

/** "09:30" <-> 570, for <input type="time">. */
export function minutesToHHMM(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

export function hhmmToMinutes(value: string): number {
  const [h, m] = value.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}
