"use client";

import { useEffect } from "react";

/**
 * Registers Daybook's service worker (public/sw.js, DB-227) so the app can
 * be installed on a phone and shows a "You're offline" page when the
 * connection drops. Only on a production build: in development it would
 * hold on to old files between code changes.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Without it Daybook still works; it just can't show the offline page.
    });
  }, []);
  return null;
}
