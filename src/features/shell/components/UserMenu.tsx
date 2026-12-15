"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { clearDeviceData } from "@/features/pwa/clear-caches";
import { signOutAction } from "@/server/auth/actions";
import { SHOW_SHORTCUTS_EVENT } from "@/features/shortcuts/shortcut-events";
import { initialOf, type ShellUser } from "../shell.types";
import { useDismiss } from "../use-dismiss";
import { useTranslations } from "next-intl";

/** The avatar in the top bar. Opens your name, email and Sign out. */
export function UserMenu({ user }: { user: ShellUser }) {
  const t = useTranslations("shell");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, ref, close);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={t("account")}
        aria-expanded={open}
        aria-haspopup="menu"
        className="bg-brand-ink text-brand hover:ring-accent grid size-11 place-items-center overflow-hidden rounded-full sm:size-10 font-bold ring-2 ring-transparent transition"
      >
        {user.image ? (
          // A plain img: Google avatars are small, and next/image would need a host allowlist.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.image}
            alt=""
            className="size-full object-cover"
            referrerPolicy="no-referrer"
          />
        ) : (
          initialOf(user)
        )}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.14 }}
            className="border-line bg-surface text-ink shadow-card absolute top-12 right-0 z-50 w-64 rounded-2xl border p-2"
          >
            <div className="px-3 pt-1 pb-2">
              <p className="truncate text-sm font-semibold">{user.name ?? t("signedIn")}</p>
              {user.email && <p className="text-muted truncate text-xs">{user.email}</p>}
            </div>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                close();
                window.dispatchEvent(new Event(SHOW_SHORTCUTS_EVENT));
              }}
              className="hover:bg-surface-2 border-line hidden min-h-11 w-full items-center gap-3 rounded-xl border-t px-3 py-2.5 text-left text-sm transition sm:flex"
            >
              <Icon name="keyboard" size={18} className="text-muted" /> {t("shortcuts")}
              <span className="text-faint ml-auto text-xs">?</span>
            </button>
            <form
              action={signOutAction}
              // On a shared phone, leave nothing of this person behind (DB-227).
              onSubmit={() => void clearDeviceData()}
              className="border-line border-t pt-1"
            >
              <button
                type="submit"
                role="menuitem"
                className="hover:bg-surface-2 flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition"
              >
                <Icon name="logout" size={18} className="text-muted" /> {t("signOut")}
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
