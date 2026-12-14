"use client";

import { useEffect } from "react";
import { apiFetch, jsonBody } from "@/lib/http-client";
import { settingsKey, type UserSettingsDto } from "../settings.types";

/**
 * Until the person picks a time zone in Settings, follow the browser's.
 * Runs once per page load and sends nothing when the zone already matches.
 * The server ignores the browser's zone once a zone has been chosen.
 */
export function TimeZoneSync() {
  useEffect(() => {
    const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!browserZone) return;
    void (async () => {
      try {
        const s = await apiFetch<UserSettingsDto>(settingsKey);
        if (s.timeZoneSetByUser || s.timeZone === browserZone) return;
        await apiFetch(settingsKey, {
          method: "PATCH",
          body: jsonBody({ detectedTimeZone: browserZone }),
        });
      } catch {
        // Not worth bothering the person: we try again on the next visit.
      }
    })();
  }, []);
  return null;
}
