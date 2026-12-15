import "server-only";
import type { Account as AuthAccount } from "next-auth";
import { prisma } from "@/server/db/prisma";

export function findGoogleAccount(userId: string) {
  return prisma.account.findFirst({ where: { userId, provider: "google" } });
}

/** Stores the newest tokens and granted scopes after a Google sign-in. */
export async function saveGoogleTokens(account: AuthAccount) {
  await prisma.account.updateMany({
    where: { provider: "google", providerAccountId: account.providerAccountId },
    data: {
      access_token: account.access_token ?? undefined,
      expires_at: account.expires_at ?? undefined,
      scope: account.scope ?? undefined,
      id_token: account.id_token ?? undefined,
      // Google only sends a refresh token when the user is asked for consent,
      // so never overwrite a stored one with "nothing".
      ...(account.refresh_token ? { refresh_token: account.refresh_token } : {}),
    },
  });
}

export function updateAccessToken(
  providerAccountId: string,
  data: { access_token: string; expires_at: number; refresh_token?: string },
) {
  return prisma.account.update({
    where: { provider_providerAccountId: { provider: "google", providerAccountId } },
    data,
  });
}

export function clearGoogleTokens(providerAccountId: string) {
  return prisma.account.update({
    where: { provider_providerAccountId: { provider: "google", providerAccountId } },
    data: { refresh_token: null, access_token: null, expires_at: null },
  });
}

/** Forgets every token and the calendar scope. The account stays, so Google sign-in still works. */
export function removeCalendarAccess(providerAccountId: string, scope: string | null) {
  return prisma.account.update({
    where: { provider_providerAccountId: { provider: "google", providerAccountId } },
    data: { refresh_token: null, access_token: null, expires_at: null, scope },
  });
}
