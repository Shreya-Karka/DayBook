"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/cn";
import { NAV_ITEMS, isActivePath, workspaceHref } from "../shell.types";
import { useTranslations } from "next-intl";

/** The screens of a workspace, as tabs. The current one is lime. */
export function NavTabs({ workspaceId }: { workspaceId: string }) {
  const pathname = usePathname();
  const t = useTranslations("nav");
  return (
    <nav aria-label={t("screens")} className="flex items-center gap-1">
      {NAV_ITEMS.map((item) => {
        const active = isActivePath(pathname, workspaceId, item.segment);
        return (
          <Link
            key={item.segment || "home"}
            href={workspaceHref(workspaceId, item.segment)}
            aria-current={active ? "page" : undefined}
            aria-label={t(item.name)}
            className={cn(
              "flex h-10 items-center gap-2 rounded-full px-4 text-[15px] font-semibold transition",
              active
                ? "bg-accent text-accent-ink"
                : "text-brand-ink/80 hover:text-brand-ink hover:bg-white/10",
            )}
          >
            <Icon name={item.icon} size={18} />
            <span className="hidden sm:inline">{t(item.name)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
