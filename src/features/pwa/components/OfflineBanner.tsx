"use client";

import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { Icon } from "@/components/ui/Icon";

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/**
 * A plain line under the top bar while the device has no connection
 * (DB-227), so nobody wonders why a change didn't save. It goes away by
 * itself when the connection comes back.
 */
export function OfflineBanner() {
  const t = useTranslations("pwa");
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  if (online) return null;
  return (
    <div
      role="status"
      className="bg-high-soft text-ink border-line flex items-center justify-center gap-2 border-b px-4 py-2 text-sm"
    >
      <Icon name="offline" size={16} className="text-high shrink-0" />
      {t("offline")}
    </div>
  );
}
