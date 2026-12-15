/**
 * Auth.js sends people back to the sign-in page with ?error=<code> when
 * something goes wrong. Each known code has its own message under
 * "signIn.errors" in messages/<lang>.json. Unknown codes get a general
 * message; we never echo the raw code text.
 */
const KNOWN = [
  "OAuthAccountNotLinked",
  "AccessDenied",
  "Configuration",
  "Verification",
  "EmailInvalid",
  "EmailSignin",
] as const;

export type SignInErrorKey = (typeof KNOWN)[number] | "Default";

/** Which message to show for an Auth.js error code, or null when there is none. */
export function signInErrorKey(code: unknown): SignInErrorKey | null {
  if (typeof code !== "string" || code === "") return null;
  return (KNOWN as readonly string[]).includes(code) ? (code as SignInErrorKey) : "Default";
}

/** Expired or reused email links get their own friendly screen. */
export function isExpiredLinkError(code: unknown): boolean {
  return code === "Verification";
}
