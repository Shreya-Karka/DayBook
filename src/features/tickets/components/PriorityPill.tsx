import { cn } from "@/lib/cn";
import { PRIORITY_STYLE } from "../ticket.format";
import { PRIORITY_LABEL, type TicketPriority } from "../ticket.types";

export function PriorityDot({
  priority,
  className,
}: {
  priority: TicketPriority;
  className?: string;
}) {
  return (
    <span
      role="img"
      className={cn(
        "inline-block size-2.5 shrink-0 rounded-full",
        PRIORITY_STYLE[priority].dot,
        className,
      )}
      aria-label={`${PRIORITY_LABEL[priority]} urgency`}
    />
  );
}

export function PriorityPill({ priority }: { priority: TicketPriority }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full px-2 text-xs font-semibold",
        PRIORITY_STYLE[priority].pill,
      )}
    >
      <span className={cn("size-1.5 rounded-full", PRIORITY_STYLE[priority].dot)} />
      {PRIORITY_LABEL[priority]}
    </span>
  );
}
