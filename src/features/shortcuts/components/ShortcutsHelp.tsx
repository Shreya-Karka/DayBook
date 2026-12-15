"use client";

import { useTranslations } from "next-intl";
import { Dialog } from "@/components/ui/Dialog";
import { Kbd } from "@/components/ui/Kbd";
import { GLOBAL_SHORTCUTS, SCREEN_SHORTCUTS } from "../shortcuts";

/** Keys with a name that differs by language. */
const NAMED_KEYS = { Shift: "shift", Enter: "enter", Esc: "esc" } as const;

function Keys({ keys }: { keys: string[] }) {
  const t = useTranslations("shortcuts.keys");
  return (
    <span className="flex shrink-0 items-center gap-1">
      {keys.map((k) => (
        <Kbd key={k}>{k in NAMED_KEYS ? t(NAMED_KEYS[k as keyof typeof NAMED_KEYS]) : k}</Kbd>
      ))}
    </span>
  );
}

function Row({ label, keys, where }: { label: string; keys: string[]; where?: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <dt className="text-sm">
        {label}
        {where && <span className="text-faint"> · {where}</span>}
      </dt>
      <dd>
        <Keys keys={keys} />
      </dd>
    </div>
  );
}

/** The list of shortcuts, opened with "?" or from the account menu (DB-38). */
export function ShortcutsHelp({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations("shortcuts");
  return (
    <Dialog open={open} title={t("title")} onClose={onClose}>
      <h3 className="text-muted text-xs font-semibold tracking-wide uppercase">{t("anywhere")}</h3>
      <dl className="divide-line mb-5 divide-y">
        {GLOBAL_SHORTCUTS.map((s) => (
          <Row key={s.action} label={t(`global.${s.action}`)} keys={s.keys} />
        ))}
      </dl>
      <h3 className="text-muted text-xs font-semibold tracking-wide uppercase">{t("onScreen")}</h3>
      <dl className="divide-line mb-4 divide-y">
        {SCREEN_SHORTCUTS.map((s) => (
          <Row key={s.id} label={t(`screen.${s.id}`)} keys={s.keys} where={t(`where.${s.where}`)} />
        ))}
      </dl>
      <p className="text-faint text-xs">{t("offWhileTyping")}</p>
    </Dialog>
  );
}
