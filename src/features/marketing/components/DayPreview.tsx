import { useTranslations } from "next-intl";
import { PreviewDay } from "./PreviewDay";

/**
 * A still picture of one planned day, drawn in HTML so it is sharp on every
 * screen and follows light and dark mode. Shows the idea in one glance:
 * work sits on the clock, urgent work stands out, and moved work is counted.
 */
export function DayPreview() {
  const t = useTranslations("landing.preview");
  const blocks = [
    { time: "9:00", title: t("standup"), meta: t("meeting"), kind: "meeting" },
    {
      time: "9:30",
      title: t("loginBug"),
      meta: t("urgent2h"),
      kind: "urgent",
      badge: t("moved", { count: 2 }),
    },
    { time: "11:30", title: t("pricingDoc"), meta: "1h", kind: "task" },
    { time: "14:00", title: t("clientEmail"), meta: "30m", kind: "task" },
  ] as const;
  return (
    <figure
      aria-label={t("label")}
      className="bg-surface border-line w-full max-w-[460px] rounded-3xl border p-5 shadow-[0_24px_60px_-30px_rgba(0,40,30,0.35)]"
    >
      <figcaption className="mb-4 flex items-baseline justify-between">
        <span className="text-ink text-[15px] font-semibold">
          <PreviewDay />
        </span>
        <span className="text-muted text-xs">{t("load")}</span>
      </figcaption>
      <ol className="flex flex-col gap-3">
        {blocks.map((b) => (
          <li key={b.time} className="flex items-center gap-4">
            <span className="text-muted w-11 shrink-0 text-xs tabular-nums">{b.time}</span>
            <div
              className={
                b.kind === "meeting"
                  ? "bg-surface-2 flex-1 rounded-xl px-3 py-2.5"
                  : b.kind === "urgent"
                    ? "bg-brand flex-1 rounded-xl px-3 py-2.5 text-white"
                    : "border-line flex-1 rounded-xl border border-l-4 border-l-[var(--color-brand)] px-3 py-2.5"
              }
            >
              <p className="text-[14px] font-semibold">{b.title}</p>
              <p className={b.kind === "urgent" ? "text-xs text-white/80" : "text-muted text-xs"}>
                {b.meta}
              </p>
            </div>
            {"badge" in b && (
              <span className="bg-accent text-accent-ink shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold">
                {b.badge}
              </span>
            )}
          </li>
        ))}
      </ol>
    </figure>
  );
}
