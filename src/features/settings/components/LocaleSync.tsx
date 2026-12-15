"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import useSWR from "swr";
import { fetcher } from "@/lib/http-client";
import { readLocaleCookie, writeLocaleCookie } from "@/i18n/locale-cookie";
import { settingsKey, type UserSettingsDto } from "../settings.types";

/**
 * The language picked in Settings follows the person to every device. When
 * this browser's language cookie doesn't match the saved choice, it is
 * updated and the page is drawn again in that language. With no saved
 * choice, the browser's own language is left alone.
 */
export function LocaleSync() {
  const router = useRouter();
  const { data } = useSWR<UserSettingsDto>(settingsKey, fetcher);
  const saved = data?.locale ?? null;

  useEffect(() => {
    if (!saved || readLocaleCookie() === saved) return;
    writeLocaleCookie(saved);
    router.refresh();
  }, [saved, router]);

  return null;
}
