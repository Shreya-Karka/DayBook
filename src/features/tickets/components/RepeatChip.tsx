import { Icon } from "@/components/ui/Icon";
import { repeatLabel } from "../ticket.format";
import type { TicketDto } from "../ticket.types";
import { useTranslations } from "next-intl";
import { useFormats } from "@/features/settings/hooks/useFormats";

/**
 * A small repeat mark for rows and cards (DB-199). The visible part is an
 * icon; the words say how it repeats, for screen readers and on hover.
 * Renders nothing for a ticket that doesn't repeat.
 */
export function RepeatChip({ ticket }: { ticket: Pick<TicketDto, "repeat"> }) {
  const t = useTranslations();
  const { locale } = useFormats();
  if (!ticket.repeat) return null;
  const label = repeatLabel(ticket.repeat, t, locale);
  return (
    <span
      className="bg-surface-2 text-muted inline-flex h-6 items-center rounded-full px-1.5"
      title={label}
    >
      <Icon name="repeat" size={12} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}
