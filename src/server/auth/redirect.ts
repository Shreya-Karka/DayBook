/**
 * Where to send someone after they sign in.
 *
 * The "next" value comes from the URL, so anyone can put anything in it. We
 * only accept paths inside the planner (/app...). Everything else, including
 * full addresses like https://evil.example or protocol-relative //evil.example,
 * falls back to /app. This stops Daybook being used as an "open redirect" in a
 * phishing link.
 */
export const DEFAULT_AFTER_SIGN_IN = "/app";

export function safeNextPath(next: unknown): string {
  if (typeof next !== "string") return DEFAULT_AFTER_SIGN_IN;
  if (!next.startsWith("/app")) return DEFAULT_AFTER_SIGN_IN;
  if (next.startsWith("//") || next.includes("\\")) return DEFAULT_AFTER_SIGN_IN;
  // "/app" itself, "/app/...", "/app?..." are fine; "/apple" is not ours.
  const after = next.charAt(4);
  if (after !== "" && after !== "/" && after !== "?" && after !== "#") return DEFAULT_AFTER_SIGN_IN;
  return next;
}
