"use client";

import { Dialog } from "@/components/ui/Dialog";
import { Kbd } from "@/components/ui/Kbd";
import { GLOBAL_SHORTCUTS, SCREEN_SHORTCUTS, type ShortcutInfo } from "../shortcuts";

function Keys({ keys }: { keys: string[] }) {
  return (
    <span className="flex shrink-0 items-center gap-1">
      {keys.map((k) => (
        <Kbd key={k}>{k}</Kbd>
      ))}
    </span>
  );
}

function Row({ item, where }: { item: ShortcutInfo; where?: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <dt className="text-sm">
        {item.label}
        {where && <span className="text-faint"> · {where}</span>}
      </dt>
      <dd>
        <Keys keys={item.keys} />
      </dd>
    </div>
  );
}

/** The list of shortcuts, opened with "?" or from the account menu (DB-38). */
export function ShortcutsHelp({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} title="Keyboard shortcuts" onClose={onClose}>
      <h3 className="text-muted text-xs font-semibold tracking-wide uppercase">Anywhere</h3>
      <dl className="divide-line mb-5 divide-y">
        {GLOBAL_SHORTCUTS.map((s) => (
          <Row key={s.action} item={s} />
        ))}
      </dl>
      <h3 className="text-muted text-xs font-semibold tracking-wide uppercase">On a screen</h3>
      <dl className="divide-line mb-4 divide-y">
        {SCREEN_SHORTCUTS.map((s) => (
          <Row key={`${s.where}-${s.label}`} item={s} where={s.where} />
        ))}
      </dl>
      <p className="text-faint text-xs">
        Shortcuts are off while you type in a box, so letters always go where you are typing.
      </p>
    </Dialog>
  );
}
