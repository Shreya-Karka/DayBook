# 0003: How Daybook shows more than one language

Status: accepted (2026-12-15) · Jira: DB-161

## Context

Every word on screen, in toasts, in error answers and in the sign-in email
was written straight into the code. Adding a second language (Spanish,
DB-163) would mean changing every screen. We want words in one place per
language, plurals handled for each language, and a build that fails when a
word is missing.

## Decision

We use **next-intl** (version pinned in `package.json`).

1. Words live in `messages/<language>.json`, grouped by screen (`today`,
   `board`, `calendar`, `settings`, `errors` and so on). English
   (`messages/en.json`) is the source.
2. Plurals and names use the ICU message format, for example
   `{count, plural, one {# note} other {# notes}}`, so each language says
   "one" and "many" its own way.
3. Keys are typed from `en.json` (`src/i18n/global.d.ts`). Using a key that
   doesn't exist fails `npm run typecheck`, so it fails CI.
4. `src/i18n/config.test.ts` checks that every language file has exactly the
   same keys as English, so a half-translated file fails CI too.
5. No language in the address. The language comes from the
   `daybook-locale` cookie, then the browser's own list, then English
   (`pickLocale` in `src/i18n/config.ts`). This keeps every link and
   bookmark the same for everyone.
6. A signed-in person can pick a language in Settings. It is saved on their
   account (`User.locale`; empty means "same as my browser") and
   `LocaleSync` copies it to the cookie on any device they sign in on.
   `<html lang>` always follows the language shown.
7. Small helpers that build sentences (`dueLabel`, `describeEvent`,
   `formatSlot` and others) take the translator as an argument, so they stay
   pure and are tested with the English messages (`tEn`).
8. Server errors carry a message key, not a sentence. The API turns the key
   into words in the person's language (`src/server/http/route.ts`).

## Left for later

- Dates, times, numbers and the 12 or 24 hour clock follow the language in
  DB-162. Until then some formats (like "1h 30m") stay as they are.
- Quick add understands English words only ("tomorrow", "4pm", "p1").
- Sample tickets made for the demo account stay in English.

## Alternatives

- **react-i18next**: works, but needs more setup for server components and
  has no typed keys out of the box.
- **Language in the address** (`/es/today`): better for search engines, but
  the signed-in app isn't searched, and it would change every link.
