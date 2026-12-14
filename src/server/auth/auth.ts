import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/server/db/prisma";
import { saveGoogleTokens } from "@/features/calendar/calendar.repository";
import { ensureDefaultWorkspace } from "@/features/workspaces/workspace.service";

/**
 * Auth.js configuration. Reads AUTH_SECRET, AUTH_GOOGLE_ID and
 * AUTH_GOOGLE_SECRET from the environment.
 *
 * Sessions live in the database (not in a JWT) so a session can be revoked
 * server-side by deleting its row. See docs/decisions/0001-sign-in.md.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "database" },
  providers: [Google],
  // Our own screens instead of Auth.js defaults. Errors come back to /signin
  // with ?error=..., which the page turns into friendly words.
  pages: { signIn: "/signin", error: "/signin" },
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
