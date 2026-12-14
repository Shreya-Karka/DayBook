import { addDayKey, dayInZone } from "@/lib/zoned-time";

/**
 * Words for a suggested time, shown in the person's chosen time zone (not
 * the device's), so "9:00 AM" means the same as their working hours.
 * "Today, 11:00 AM to 12:00 PM" or "Tue, Jan 5, 9:00 AM to 10:00 AM".
 */
export function formatSlot(
  slot: { start: string; end: string; day: string },
  timeZone: string,
  now: Date = new Date(),
  locale?: string,
): string {
  return `${formatDayWord(slot.day, slot.start, timeZone, now, locale)}, ${formatTimeRange(slot, timeZone, locale)}`;
}

/** "Today", "Tomorrow" or "Wed, Jan 6" for a day in the person's time zone. */
export function formatDayWord(
  day: string,
  instantOnThatDay: string,
  timeZone: string,
  now: Date = new Date(),
  locale?: string,
): string {
  const today = dayInZone(now, timeZone);
  if (day === today) return "Today";
  if (day === addDayKey(today, 1)) return "Tomorrow";
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(new Date(instantOnThatDay));
}

/** "9:00 AM to 10:30 AM" in the person's time zone. */
export function formatTimeRange(
  slot: { start: string; end: string },
  timeZone: string,
  locale?: string,
): string {
  const time = new Intl.DateTimeFormat(locale, { timeZone, hour: "numeric", minute: "2-digit" });
  return `${time.format(new Date(slot.start))} to ${time.format(new Date(slot.end))}`;
}

/** Items grouped by their day, in the order the days first appear. */
export function groupByDay<T extends { day: string }>(items: T[]): { day: string; items: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const item of items) groups.set(item.day, [...(groups.get(item.day) ?? []), item]);
  return [...groups].map(([day, list]) => ({ day, items: list }));
}

/** A short word for how full the day already is. */
export function loadWord(dayLoad: number): string {
  if (dayLoad < 0.25) return "Quiet day";
  if (dayLoad < 0.6) return "Some plans";
  return "Busy day";
}
