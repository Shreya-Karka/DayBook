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
  const time = new Intl.DateTimeFormat(locale, { timeZone, hour: "numeric", minute: "2-digit" });
  const today = dayInZone(now, timeZone);
  const dayWord =
    slot.day === today
      ? "Today"
      : slot.day === addDayKey(today, 1)
        ? "Tomorrow"
        : new Intl.DateTimeFormat(locale, {
            timeZone,
            weekday: "short",
            month: "short",
            day: "numeric",
          }).format(new Date(slot.start));
  return `${dayWord}, ${time.format(new Date(slot.start))} to ${time.format(new Date(slot.end))}`;
}

/** A short word for how full the day already is. */
export function loadWord(dayLoad: number): string {
  if (dayLoad < 0.25) return "Quiet day";
  if (dayLoad < 0.6) return "Some plans";
  return "Busy day";
}
