/**
 * Pure rules for installing Daybook on a phone (DB-227). No browser APIs,
 * so they are unit tested directly.
 */

/** localStorage key that remembers the install hint was closed. */
export const INSTALL_HINT_KEY = "daybook.installHint.dismissed";

/** The service worker's caches all start with this. */
export const CACHE_PREFIX = "daybook-";

export type InstallWay = "prompt" | "ios" | null;

export interface InstallContext {
  /** Narrower than the sm breakpoint (640px). */
  isPhone: boolean;
  /** Already opened from the home screen. */
  standalone: boolean;
  /** Closed once before. */
  dismissed: boolean;
  /** The browser offered its own install prompt (Chrome on Android). */
  canPrompt: boolean;
  userAgent: string;
}

/** iPhone and iPad Safari have no install prompt; people use Share > Add to Home Screen. */
export function isIos(userAgent: string): boolean {
  return /iPhone|iPad|iPod/i.test(userAgent);
}

/**
 * How to suggest installing, or null to say nothing: only on phones, only
 * once, and never inside the installed app.
 */
export function installWay(ctx: InstallContext): InstallWay {
  if (!ctx.isPhone || ctx.standalone || ctx.dismissed) return null;
  if (ctx.canPrompt) return "prompt";
  if (isIos(ctx.userAgent)) return "ios";
  return null;
}

/** The caches to delete on sign-out: Daybook's own, and no one else's. */
export function cachesToClear(names: string[]): string[] {
  return names.filter((name) => name.startsWith(CACHE_PREFIX));
}
