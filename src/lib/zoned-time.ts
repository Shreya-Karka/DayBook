/**
 * Time zone helpers that work the same on the server and in the browser.
 *
 * The server runs in UTC, but "9 AM on Monday" means 9 AM where the person
 * lives. These helpers turn a calendar day plus a wall-clock time in a named
 * zone (like "America/Chicago") into a real instant, and back. They use
 * only Intl, so daylight-saving changes are handled by the platform.
 *
 * A "day key" is a calendar day written as YYYY-MM-DD with no time or zone.
 */

const dayFormatters = new Map<string, Intl.DateTimeFormat>();
const partsFormatters = new Map<string, Intl.DateTimeFormat>();

function dayFormatter(timeZone: string): Intl.DateTimeFormat {
  let f = dayFormatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    dayFormatters.set(timeZone, f);
  }
  return f;
}

function partsFormatter(timeZone: string): Intl.DateTimeFormat {
  let f = partsFormatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    partsFormatters.set(timeZone, f);
  }
  return f;
}

/** True when the platform knows the zone name. */
export function isKnownTimeZone(timeZone: string): boolean {
  try {
    dayFormatter(timeZone);
    return true;
  } catch {
    return false;
  }
}

/**
 * The calendar day an instant falls on for someone in `timeZone`. Unknown
 * zones fall back to UTC, so a bad setting never breaks a save.
 */
export function dayInZone(instant: Date, timeZone: string): string {
  try {
    return dayFormatter(timeZone).format(instant);
  } catch {
    return instant.toISOString().slice(0, 10);
  }
}

/** How far `timeZone` is ahead of UTC at `instant`, in milliseconds. */
function offsetMs(instant: Date, timeZone: string): number {
  const parts = partsFormatter(timeZone).formatToParts(instant);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  const wallAsUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
    get("second"),
  );
  const wholeSeconds = Math.floor(instant.getTime() / 1000) * 1000;
  return wallAsUtc - wholeSeconds;
}

function parseDayKey(day: string): [number, number, number] {
  const [y, m, d] = day.split("-").map(Number);
  return [y ?? 1970, (m ?? 1) - 1, d ?? 1];
}

/**
 * The instant when the clock in `timeZone` shows `minutes` after midnight
 * on `day`. On the night the clocks jump forward, a time that doesn't exist
 * (2:30 AM) lands just after the jump, which is what people expect.
 */
export function zonedTime(day: string, minutes: number, timeZone: string): Date {
  const zone = isKnownTimeZone(timeZone) ? timeZone : "UTC";
  const [y, m, d] = parseDayKey(day);
  const wall = Date.UTC(y, m, d, 0, minutes);
  // Guess with the offset at the wall time, then correct once with the
  // offset at the guessed instant. Two steps are enough around DST changes.
  const guess = wall - offsetMs(new Date(wall), zone);
  const offset = offsetMs(new Date(guess), zone);
  const corrected = wall - offset;
  // When the wall time falls in the hour the clocks skip, the corrected
  // instant would show an earlier time; the first guess is just after the jump.
  return new Date(offsetMs(new Date(corrected), zone) === offset ? corrected : guess);
}

/** The day key `days` calendar days after `day`. */
export function addDayKey(day: string, days: number): string {
  const [y, m, d] = parseDayKey(day);
  return new Date(Date.UTC(y, m, d + days)).toISOString().slice(0, 10);
}

/**
 * Minutes after midnight that the clock in `timeZone` shows at `instant`,
 * from 0 to 1439. On a clock-change day this is the wall clock, not the
 * time since midnight: 9:00 AM is always 540.
 */
export function minuteInZone(instant: Date, timeZone: string): number {
  const zone = isKnownTimeZone(timeZone) ? timeZone : "UTC";
  const wall = instant.getTime() + offsetMs(instant, zone);
  const ms = ((wall % 86_400_000) + 86_400_000) % 86_400_000;
  return Math.floor(ms / 60_000);
}

/** 0 = Sunday ... 6 = Saturday, for a calendar day. */
export function weekdayOfDayKey(day: string): number {
  const [y, m, d] = parseDayKey(day);
  return new Date(Date.UTC(y, m, d)).getUTCDay();
}
