import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/cn";
import { dueLabel } from "../ticket.format";
import type { TicketDto } from "../ticket.types";
import { useTranslations } from "next-intl";
import { useFormats } from "@/features/settings/hooks/useFormats";

const TONE = {
  overdue: "bg-urgent-soft text-urgent",
  soon: "bg-high-soft text-high",
  later: "bg-surface-2 text-muted",
} as const;

/** Small "Due tomorrow" / "Overdue · Dec 12" label. Renders nothing without a due date. */
export function DueChip({ ticket }: { ticket: Pick<TicketDto, "dueDate" | "status"> }) {
  const t = useTranslations();
  const { locale } = useFormats();
  const due = dueLabel(ticket, t, undefined, locale);
  if (!due) return null;
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-full px-2 text-xs font-medium whitespace-nowrap",
        TONE[due.tone],
      )}
    >
      <Icon name="flag" size={12} />
      {due.text}
    </span>
  );
}
