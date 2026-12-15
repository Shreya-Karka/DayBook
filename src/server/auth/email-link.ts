import { z } from "zod";

/**
 * Email-link sign-in ("magic link"). Daybook never stores passwords: we email
 * a one-time link that signs the person in. See docs/decisions/0001-sign-in.md.
 */

/** How long a sign-in link works, in seconds. Short on purpose. */
export const EMAIL_LINK_MAX_AGE = 10 * 60;

/** Cookie that remembers which address we just emailed, for "Check your email". */
export const EMAIL_HINT_COOKIE = "daybook-email-hint";

/** Email sign-in is only offered when a Resend key is set. */
export function isEmailSignInEnabled(env: Record<string, string | undefined> = process.env) {
  return Boolean(env.AUTH_RESEND_KEY);
}

const emailSchema = z.string().trim().toLowerCase().max(254).email();

/** Returns a clean, lower-case address, or null if it isn't a valid email. */
export function parseEmail(value: unknown): string | null {
  const result = emailSchema.safeParse(value);
  return result.success ? result.data : null;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** The email's words, from "email" in messages/<lang>.json. */
export type EmailWords = (
  key: "subject" | "heading" | "linkIntro" | "expires" | "clickToSignIn" | "button" | "ignore",
  values?: { minutes: number },
) => string;

/** The email itself: short, plain, one button, in the person's language. */
export function buildSignInEmail(url: string, t: EmailWords, lang = "en") {
  const minutes = EMAIL_LINK_MAX_AGE / 60;
  const subject = t("subject");
  const text = [t("linkIntro"), url, "", t("expires", { minutes }), t("ignore")].join("\n");
  const safeUrl = escapeHtml(url);
  const html = `<!doctype html>
<html lang="${lang}"><body style="margin:0;padding:32px 16px;background:#f6f7f4;font-family:Inter,Arial,sans-serif;color:#151a17">
  <table role="presentation" width="100%" style="max-width:440px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px">
    <tr><td>
      <p style="margin:0 0 8px;font-size:20px;font-weight:700">${escapeHtml(t("heading"))}</p>
      <p style="margin:0 0 24px;font-size:15px;line-height:1.5;color:#5b625e">${escapeHtml(t("clickToSignIn", { minutes }))}</p>
      <a href="${safeUrl}" style="display:inline-block;background:#00695c;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 20px;border-radius:12px">${escapeHtml(t("button"))}</a>
      <p style="margin:24px 0 0;font-size:13px;line-height:1.5;color:#5b625e">${escapeHtml(t("ignore"))}</p>
    </td></tr>
  </table>
</body></html>`;
  return { subject, text, html };
}

type SendParams = {
  to: string;
  url: string;
  from: string;
  apiKey: string;
  t: EmailWords;
  lang: string;
};

/** Sends the link through Resend's HTTP API. Throws if Resend says no. */
export async function sendSignInEmail(
  { to, url, from, apiKey, t, lang }: SendParams,
  fetchImpl: typeof fetch = fetch,
) {
  const { subject, text, html } = buildSignInEmail(url, t, lang);
  const res = await fetchImpl("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, subject, text, html }),
  });
  if (!res.ok) {
    // Keep the message short: no key, no email address in logs.
    throw new Error(`Resend refused the sign-in email (status ${res.status}).`);
  }
}
