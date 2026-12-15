import { createTranslator } from "next-intl";
import en from "../../messages/en.json";

/**
 * Integration tests call route handlers directly, outside a Next.js request,
 * so next-intl's server helpers have no request to read the language from.
 * This stand-in answers in English, the same words a browser with no
 * language preference would get.
 */
export async function getTranslations(namespace?: string) {
  return createTranslator({ locale: "en", messages: en, namespace: namespace as never });
}

export async function getLocale() {
  return "en";
}
