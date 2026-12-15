"use client";

import { useLocale } from "next-intl";
import { useMemo } from "react";
import useSWR from "swr";
import { resolveFormats, type Formats } from "@/i18n/formats";
import { useRegion } from "@/i18n/RegionProvider";
import { fetcher } from "@/lib/http-client";
import { settingsKey, type UserSettingsDto } from "../settings.types";

/**
 * How this person's dates and times are written (DB-162): their region, with
 * the clock and first day of the week from Settings when they picked one.
 * Pass `formats.locale` to every Intl formatter and date helper.
 */
export function useFormats(): Formats {
  const appLocale = useLocale();
  const region = useRegion() ?? appLocale;
  const { data } = useSWR<UserSettingsDto>(settingsKey, fetcher);
  const clock = data?.clock ?? null;
  const weekStart = data?.weekStart ?? null;
  return useMemo(() => resolveFormats(region, { clock, weekStart }), [region, clock, weekStart]);
}
