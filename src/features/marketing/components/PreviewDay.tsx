"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatPreviewDay } from "../preview-day";

/**
 * "Today · Tue 15" on the landing page's sample day, using the visitor's own
 * clock (DB-232). The page is built ahead of time, so the date is filled in
 * the browser; until then it reads just "Today".
 */
export function PreviewDay() {
  const t = useTranslations("landing.preview");
  const locale = useLocale();
  const [date, setDate] = useState<string | null>(null);

  useEffect(() => {
    setDate(formatPreviewDay(new Date(), locale));
  }, [locale]);

  return <>{date ? t("day", { date }) : t("today")}</>;
}
