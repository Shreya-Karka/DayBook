"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/cn";
import { workspaceHref } from "@/features/shell/shell.types";

/**
 * Switches between the weekly review and Insights (DB-226). Insights lives
 * under Review, so the phone tab bar keeps six tabs that each fit a thumb.
 */
export function ReviewViews({
  workspaceId,
  current,
}: {
  workspaceId: string;
  current: "week" | "insights";
}) {
  const t = useTranslations("review.views");
  const views = [
    { name: "week", href: workspaceHref(workspaceId, "review") },
    { name: "insights", href: workspaceHref(workspaceId, "review/insights") },
  ] as const;
  return (
    <nav aria-label={t("label")} className="bg-surface-2 inline-flex self-start rounded-full p-1">
      {views.map((v) => (
        <Link
          key={v.name}
          href={v.href}
          aria-current={current === v.name ? "page" : undefined}
          className={cn(
            "flex min-h-11 items-center rounded-full px-4 sm:min-h-9 text-sm font-semibold transition",
            current === v.name ? "bg-surface text-ink shadow-card" : "text-muted hover:text-ink",
          )}
        >
          {t(v.name)}
        </Link>
      ))}
    </nav>
  );
}
