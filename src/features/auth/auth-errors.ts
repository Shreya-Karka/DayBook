/**
 * Auth.js sends people back to the sign-in page with ?error=<code> when
 * something goes wrong. These are the friendly words we show for each code.
 * Unknown codes get a general message; we never echo the raw code text.
 */
const MESSAGES: Record<string, string> = {
  OAuthAccountNotLinked:
    "This email already signs in another way. Use the same method you used before.",
  AccessDenied: "Sign-in was cancelled or not allowed. Please try again.",
  Configuration: "Sign-in isn't set up correctly yet. Please try again later.",
  Verification: "That sign-in link has expired or was already used.",
  EmailInvalid: "Please enter a valid email address.",
  EmailSignin: "We couldn't send the email just now. Please try again, or use Google.",
};

export function signInErrorMessage(code: unknown): string | null {
  if (typeof code !== "string" || code === "") return null;
  return MESSAGES[code] ?? "Something went wrong while signing in. Please try again.";
}

/** Expired or reused email links get their own friendly screen. */
export function isExpiredLinkError(code: unknown): boolean {
  return code === "Verification";
}
