import { GOOGLE_FREEBUSY_SCOPE } from "./calendar.types";

/** The parts of a stored Google account that tell us about calendar access. */
export interface GoogleGrant {
  scope: string | null;
  refresh_token: string | null;
}

export type ConnectionState = "connected" | "not_connected" | "reconnect_needed";

export const hasFreeBusyScope = (scope: string | null | undefined) =>
  scope?.split(/\s+/).includes(GOOGLE_FREEBUSY_SCOPE) ?? false;

/**
 * Whether the calendar is connected, judged from what we stored, with no call
 * to Google. Access that was granted but whose token is gone (revoked in the
 * Google account) needs connecting again.
 */
export function connectionState(grant: GoogleGrant | null): ConnectionState {
  if (!grant || !hasFreeBusyScope(grant.scope)) return "not_connected";
  return grant.refresh_token ? "connected" : "reconnect_needed";
}

/** The scopes left after taking calendar access away; sign-in scopes stay. */
export function withoutFreeBusy(scope: string | null): string | null {
  if (!scope) return scope;
  const left = scope.split(/\s+/).filter((s) => s && s !== GOOGLE_FREEBUSY_SCOPE);
  return left.length ? left.join(" ") : null;
}
