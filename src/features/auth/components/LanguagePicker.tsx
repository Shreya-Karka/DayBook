"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { LOCALES, LOCALE_NAMES, isLocale } from "@/i18n/config";
import { writeLocaleCookie } from "@/i18n/locale-cookie";

/**
 * A small language menu for pages seen before signing in (DB-163). It saves
 * the choice in this browser only; once signed in, Settings saves it for the
 * person on every device.
 */
export function LanguagePicker() {
  const t = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  return (
    <label className="text-muted inline-flex items-center gap-2 text-xs">
      <span>{t("language")}</span>
      <select
        className="border-line bg-surface-2 text-ink rounded-lg border px-2 py-1 text-xs"
        value={locale}
        onChange={(e) => {
          if (!isLocale(e.target.value)) return;
          writeLocaleCookie(e.target.value);
          router.refresh();
        }}
      >
        {LOCALES.map((l) => (
          <option key={l} value={l} lang={l}>
            {LOCALE_NAMES[l]}
          </option>
        ))}
      </select>
    </label>
  );
}
