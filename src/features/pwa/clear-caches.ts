import { cachesToClear } from "./pwa.rules";

/**
 * Removes what Daybook kept on this device, for sign-out on a shared phone
 * (DB-227). The service worker never stores tickets, but this makes sure
 * nothing of the last person is left. Never throws: sign-out must go on.
 */
export async function clearDeviceData(): Promise<void> {
  try {
    if ("caches" in window) {
      const names = cachesToClear(await caches.keys());
      await Promise.all(names.map((name) => caches.delete(name)));
    }
  } catch {
    // Private mode or blocked storage: there is nothing to clear.
  }
}
