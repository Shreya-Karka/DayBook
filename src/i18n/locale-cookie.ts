import { LOCALE_COOKIE, isLocale, type Locale } from "./config";

/** The language cookie's value in this browser, if it names a language we have. */
export function readLocaleCookie(): Locale | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${LOCALE_COOKIE}=([^;]*)`));
  const value = match ? decodeURIComponent(match[1]!) : null;
  return isLocale(value) ? value : null;
}

/**
 * Remembers the language for every page in this browser, for a year. Null
 * removes it, so the browser's own language is used again.
 */
export function writeLocaleCookie(locale: Locale | null): void {
  document.cookie = locale
    ? `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`
    : `${LOCALE_COOKIE}=; path=/; max-age=0; samesite=lax`;
}
