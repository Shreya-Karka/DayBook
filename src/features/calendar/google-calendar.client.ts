import "server-only";

/**
 * Thin wrapper over two Google endpoints. Kept separate from the service so
 * the service can be tested with a fake, and so all Google-specific details
 * live in one file.
 */

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const FREEBUSY_URL = "https://www.googleapis.com/calendar/v3/freeBusy";
const TIMEOUT_MS = 8_000;

export class GoogleAuthRevokedError extends Error {}
export class GoogleUnavailableError extends Error {}

export async function refreshAccessToken(refreshToken: string) {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.AUTH_GOOGLE_ID ?? "",
      client_secret: process.env.AUTH_GOOGLE_SECRET ?? "",
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.status === 400 || res.status === 401) throw new GoogleAuthRevokedError();
  if (!res.ok) throw new GoogleUnavailableError(`Token refresh failed: ${res.status}`);
  const body = (await res.json()) as {
    access_token: string;
    expires_in: number;
    refresh_token?: string;
  };
  return {
    accessToken: body.access_token,
    expiresAt: Math.floor(Date.now() / 1000) + body.expires_in,
    refreshToken: body.refresh_token,
  };
}

export async function queryFreeBusy(accessToken: string, from: Date, to: Date) {
  const res = await fetch(FREEBUSY_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      timeMin: from.toISOString(),
      timeMax: to.toISOString(),
      items: [{ id: "primary" }],
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.status === 401 || res.status === 403) throw new GoogleAuthRevokedError();
  if (!res.ok) throw new GoogleUnavailableError(`freeBusy failed: ${res.status}`);
  const body = (await res.json()) as {
    calendars?: Record<string, { busy?: { start: string; end: string }[] }>;
  };
  return body.calendars?.primary?.busy ?? [];
}

/**
 * Asks Google to forget the grant. Best effort: if Google doesn't answer, the
 * caller still forgets the tokens, so Daybook can't use them either way.
 */
export async function revokeToken(token: string) {
  const res = await fetch(REVOKE_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ token }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  // 400 means the token was already invalid, which is the outcome we want.
  if (!res.ok && res.status !== 400)
    throw new GoogleUnavailableError(`Revoke failed: ${res.status}`);
}
