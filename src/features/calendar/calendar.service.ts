import "server-only";
import type { BusyQuery } from "./calendar.schemas";
import { isGoogleSignInEnabled } from "@/server/auth/sign-in-options";
import { connectionState, hasFreeBusyScope, withoutFreeBusy } from "./calendar.status";
import type { BusyResponseDto, CalendarConnectionDto } from "./calendar.types";
import * as repo from "./calendar.repository";
import * as google from "./google-calendar.client";

const REFRESH_MARGIN_SECONDS = 60;

/**
 * Reads the user's busy times from Google Calendar. Never throws for
 * calendar problems: the planner must keep working without a calendar, so
 * failures come back as a status the UI can explain.
 */
export async function getBusy(userId: string, query: BusyQuery): Promise<BusyResponseDto> {
  const account = await repo.findGoogleAccount(userId);
  const granted = hasFreeBusyScope(account?.scope);
  if (!account || !granted || !account.refresh_token) return { status: "not_connected", busy: [] };

  try {
    let accessToken = account.access_token;
    const expired =
      !account.expires_at || account.expires_at - REFRESH_MARGIN_SECONDS < Date.now() / 1000;
    if (!accessToken || expired) {
      const fresh = await google.refreshAccessToken(account.refresh_token);
      await repo.updateAccessToken(account.providerAccountId, {
        access_token: fresh.accessToken,
        expires_at: fresh.expiresAt,
        ...(fresh.refreshToken ? { refresh_token: fresh.refreshToken } : {}),
      });
      accessToken = fresh.accessToken;
    }
    const busy = await google.queryFreeBusy(accessToken, new Date(query.from), new Date(query.to));
    return { status: "connected", busy };
  } catch (err) {
    if (err instanceof google.GoogleAuthRevokedError) {
      // The grant is gone (user revoked it in their Google account). Forget
      // the dead token so we stop trying, and ask them to connect again.
      await repo.clearGoogleTokens(account.providerAccountId);
      return { status: "reconnect_needed", busy: [] };
    }
    console.warn("Google Calendar unavailable", err);
    return { status: "unavailable", busy: [] };
  }
}

/** Is the calendar connected? Read from what we stored, without calling Google. */
export async function getConnection(userId: string): Promise<CalendarConnectionDto> {
  const account = await repo.findGoogleAccount(userId);
  return { state: connectionState(account), canConnect: isGoogleSignInEnabled() };
}

/**
 * Takes calendar access away (DB-39). Google is asked to revoke the grant,
 * and the tokens are forgotten even if Google doesn't answer. Busy times are
 * never stored, so there is nothing else to delete.
 */
export async function disconnect(userId: string): Promise<CalendarConnectionDto> {
  const account = await repo.findGoogleAccount(userId);
  if (account) {
    const token = account.refresh_token ?? account.access_token;
    if (token && hasFreeBusyScope(account.scope)) {
      try {
        await google.revokeToken(token);
      } catch (err) {
        console.warn("Google didn't confirm the revoke; forgetting the tokens anyway", err);
      }
    }
    await repo.removeCalendarAccess(account.providerAccountId, withoutFreeBusy(account.scope));
  }
  return getConnection(userId);
}
