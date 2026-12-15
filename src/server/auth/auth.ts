import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Resend from "next-auth/providers/resend";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/server/db/prisma";
import { saveGoogleTokens } from "@/features/calendar/calendar.repository";
import { ensureDefaultWorkspace } from "@/features/workspaces/workspace.service";
import { getLocale, getTranslations } from "next-intl/server";
import { EMAIL_LINK_MAX_AGE, isEmailSignInEnabled, sendSignInEmail } from "./email-link";
import { isGoogleSignInEnabled } from "./sign-in-options";

/**
 * Auth.js configuration. Reads AUTH_SECRET, AUTH_GOOGLE_ID and
 * AUTH_GOOGLE_SECRET from the environment, plus AUTH_RESEND_KEY and
 * AUTH_EMAIL_FROM for email links. Every provider is optional: one whose keys
 * are missing is left out, so the app still builds and runs (DB-46).
 *
 * Sessions live in the database (not in a JWT) so a session can be revoked
 * server-side by deleting its row. See docs/decisions/0001-sign-in.md.
 */
const providers = [
  // Google checks that people own their address, so a Google sign-in may join
  // an account first made with an email link for the same address.
  ...(isGoogleSignInEnabled() ? [Google({ allowDangerousEmailAccountLinking: true })] : []),
  ...(isEmailSignInEnabled()
    ? [
        Resend({
          from: process.env.AUTH_EMAIL_FROM ?? "Daybook <onboarding@resend.dev>",
          maxAge: EMAIL_LINK_MAX_AGE,
          async sendVerificationRequest({ identifier, url, provider }) {
            // Written in the language of the page the person signed in from.
            const [t, lang] = await Promise.all([getTranslations("email"), getLocale()]);
            await sendSignInEmail({
              t,
              lang,
              to: identifier,
              url,
              from: provider.from ?? "Daybook <onboarding@resend.dev>",
              apiKey: provider.apiKey ?? "",
            });
          },
        }),
      ]
    : []),
];

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "database" },
  providers,
  // Our own screens instead of Auth.js defaults. Errors come back to /signin
  // with ?error=..., which the page turns into friendly words.
  pages: { signIn: "/signin", error: "/signin", verifyRequest: "/signin/check-email" },
  callbacks: {
    session({ session, user }) {
      // Expose the user id so the server can scope every query to it.
      session.user.id = user.id;
      return session;
    },
  },
  events: {
    // First sign-in ever: give the new person a workspace so the planner
    // never opens empty-handed.
    async createUser({ user }) {
      if (user.id) await ensureDefaultWorkspace(user.id);
    },
    // Auth.js stores tokens only when an account is first linked. When the
    // user later grants calendar access, keep the new tokens and scopes.
    async signIn({ account }) {
      if (account?.provider === "google") await saveGoogleTokens(account);
    },
  },
});
