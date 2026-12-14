import type { Metadata } from "next";
import { Icon } from "@/components/ui/Icon";

export const metadata: Metadata = { title: "Tickets" };

/**
 * The workspace home. The ticket list (DB-23) replaces this empty state; the
 * Today, Board and Calendar screens come in Sprint 3.
 */
export default function WorkspaceHomePage() {
  return (
    <section className="flex flex-col gap-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Tickets</h1>
      <div className="border-line bg-surface flex flex-col items-center gap-3 rounded-2xl border border-dashed px-6 py-16 text-center">
        <span className="bg-surface-2 text-muted grid size-12 place-items-center rounded-2xl">
          <Icon name="board" size={22} />
        </span>
        <p className="font-semibold">No tickets yet</p>
        <p className="text-muted max-w-sm text-sm">
          Your work will show up here. Adding tickets is the next step we&apos;re building.
        </p>
      </div>
    </section>
  );
}
