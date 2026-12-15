"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/cn";
import { NAV_ITEMS, isActivePath, workspaceHref } from "../shell.types";
import { useTranslations } from "next-intl";

/**
 * The screens as a tab bar fixed to the bottom of a phone screen (DB-37),
 * where a thumb can reach it. Wider screens use the tabs in the top bar
 * instead. Each tab is at least 44px tall and shows its name, and the bar
 * leaves room for the phone's home indicator.
 */
export function BottomTabs({ workspaceId }: { workspaceId: string }) {
  const pathname = usePathname();
  const t = useTranslations("nav");
  return (
    <nav
      aria-label={t("screens")}
      className="bg-surface/95 border-line fixed inset-x-0 bottom-0 z-40 rounded-t-3xl border-t pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-12px_rgb(0_0_0/0.18)] backdrop-blur sm:hidden"
    >
      <ul className="flex">
        {NAV_ITEMS.map((item) => {
          const active = isActivePath(pathname, workspaceId, item.segment);
          return (
            <li key={item.segment || "home"} className="flex-1">
              <Link
                href={workspaceHref(workspaceId, item.segment)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition",
                  active ? "text-brand-text" : "text-muted hover:text-ink",
                )}
              >
                <span
                  className={cn(
                    "grid h-7 w-11 place-items-center rounded-full transition",
                    active && "bg-accent text-accent-ink",
                  )}
                >
                  <Icon name={item.icon} size={18} />
                </span>
                <span className="max-w-full truncate px-0.5">{t(item.name)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
