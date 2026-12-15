import { useTranslations } from "next-intl";
import { useFormats } from "@/features/settings/hooks/useFormats";
import { cn } from "@/lib/cn";
import { formatDuration } from "@/lib/dates";
import type { DayLoadDto } from "@/features/scheduling/scheduling.types";
import { loadPercent } from "../today";

/** Today's planned time against the working day, as one bar (DB-33). */
export function DayLoadBar({ load }: { load: DayLoadDto }) {
  const t = useTranslations("today.load");
  const { locale } = useFormats();
  const pct = loadPercent(load);
  if (pct === null) {
    return (
      <p className="text-muted text-sm">
        {t("aDayOff")}
        {load.plannedMinutes > 0 &&
          t("plannedAnyway", { duration: formatDuration(load.plannedMinutes, locale) })}
      </p>
    );
  }
  const free = load.capacityMinutes - load.plannedMinutes;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium">
          {t("ofPlanned", {
            planned: formatDuration(load.plannedMinutes, locale),
            capacity: formatDuration(load.capacityMinutes, locale),
          })}
        </span>
        <span
          className={cn(
            "text-xs",
            load.overMinutes > 0 ? "text-urgent font-semibold" : "text-muted",
          )}
        >
          {load.overMinutes > 0
            ? t("over", { duration: formatDuration(load.overMinutes, locale) })
            : free > 0
              ? t("free", { duration: formatDuration(free, locale) })
              : t("full")}
        </span>
      </div>
      <div
        role="meter"
        aria-label={t("meter")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className="bg-surface-3 h-2.5 overflow-hidden rounded-full"
      >
        <div
          className={cn(
            "h-full rounded-full transition-all",
            load.overMinutes > 0 || pct > 85 ? "bg-urgent" : pct > 60 ? "bg-high" : "bg-medium",
          )}
          style={{ width: `${Math.max(pct, 2)}%` }}
        />
      </div>
    </div>
  );
}
