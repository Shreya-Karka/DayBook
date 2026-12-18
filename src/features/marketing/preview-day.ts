/**
 * The short weekday and day of the month for the landing page's sample day,
 * in the visitor's language, such as "Tue 15" or "mar 15" (DB-232).
 * Built from parts so English reads "Tue 15" and not "15 Tue".
 */
export function formatPreviewDay(date: Date, locale: string): string {
  const parts = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric" }).formatToParts(
    date,
  );
  const weekday = parts.find((p) => p.type === "weekday")?.value ?? "";
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  return `${weekday} ${day}`.trim();
}
