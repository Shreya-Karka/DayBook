import type { useTranslations } from "next-intl";

/**
 * A translate function for one part of the message files, like
 * Tr<"tickets">. Pure helpers (no React) take one of these, so their words
 * come from messages/<lang>.json. In a component, pass useTranslations(...).
 */
export type Namespace = NonNullable<Parameters<typeof useTranslations>[0]>;
export type Tr<N extends Namespace> = ReturnType<typeof useTranslations<N>>;

/** The translate function for the whole message file: t("tickets.status.TODO"). */
export type T = ReturnType<typeof useTranslations<never>>;
