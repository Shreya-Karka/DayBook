import { cn } from "@/lib/cn";
import { PRIORITY_STYLE } from "../ticket.format";
import type { TicketPriority } from "../ticket.types";
import { useTranslations } from "next-intl";

const PRIORITY_TEXT: Record<TicketPriority, string> = {
  URGENT: "text-urgent",
  HIGH: "text-high",
  MEDIUM: "text-medium",
  LOW: "text-low",
};

/**
 * Each urgency has its own shape as well as its own colour (DB-160), so it can
 * be told apart without seeing colour: urgent is a triangle, high a diamond,
 * medium a filled circle and low an empty ring.
 */
function PriorityShape({ priority }: { priority: TicketPriority }) {
  switch (priority) {
    case "URGENT":
      return <path d="M5 0.5 9.6 9.2H0.4Z" fill="currentColor" />;
    case "HIGH":
      return <path d="M5 0 10 5 5 10 0 5Z" fill="currentColor" />;
    case "MEDIUM":
      return <circle cx="5" cy="5" r="4.5" fill="currentColor" />;
    case "LOW":
      return <circle cx="5" cy="5" r="3.6" fill="none" stroke="currentColor" strokeWidth="1.8" />;
  }
}

export function PriorityDot({
  priority,
  className,
}: {
  priority: TicketPriority;
  className?: string;
}) {
  const t = useTranslations("tickets");
  const label = t("urgencyOf", { priority: t(`priority.${priority}`) });
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox="0 0 10 10"
      className={cn("inline-block size-2.5 shrink-0", PRIORITY_TEXT[priority], className)}
    >
      <title>{label}</title>
      <PriorityShape priority={priority} />
    </svg>
  );
}

export function PriorityPill({ priority }: { priority: TicketPriority }) {
  const t = useTranslations("tickets");
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full px-2 text-xs font-semibold",
        PRIORITY_STYLE[priority].pill,
      )}
    >
      <span aria-hidden="true" className="inline-flex">
        <PriorityDot priority={priority} className="size-2" />
      </span>
      {t(`priority.${priority}`)}
    </span>
  );
}
