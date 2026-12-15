/**
 * Settings for the public privacy policy and terms pages (DB-220).
 *
 * CONTACT_EMAIL is where people ask for their data to be deleted. Leave it
 * empty to point them at the support email Google shows on its sign-in screen.
 */
export const CONTACT_EMAIL = "";

/** The date the policy and terms last changed, as YYYY-MM-DD. */
export const LEGAL_UPDATED = "2026-12-15";

export const GOOGLE_USER_DATA_POLICY =
  "https://developers.google.com/terms/api-services-user-data-policy";

export const PRIVACY_SECTIONS = [
  "collect",
  "calendar",
  "google",
  "use",
  "share",
  "delete",
  "security",
  "changes",
] as const;

export const TERMS_SECTIONS = [
  "use",
  "content",
  "account",
  "service",
  "liability",
  "changes",
] as const;
