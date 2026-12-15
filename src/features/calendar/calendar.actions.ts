"use server";

import { redirect } from "next/navigation";
import { signIn } from "@/server/auth/auth";
import { safeNextPath } from "@/server/auth/redirect";
import { isGoogleSignInEnabled } from "@/server/auth/sign-in-options";
import { GOOGLE_FREEBUSY_SCOPE } from "./calendar.types";

/**
 * "Connect Google Calendar" (DB-39). Sends the person to Google to add one
 * read-only scope: free/busy. include_granted_scopes keeps what they already
 * allowed; prompt=consent and offline access make Google send a refresh token,
 * so busy times can be read later without asking again. Signed in already,
 * so Auth.js links this Google account to the current person.
 */
export async function connectGoogleCalendar(formData: FormData) {
  const back = safeNextPath(formData.get("next"));
  if (!isGoogleSignInEnabled()) redirect(back);
  await signIn(
    "google",
    { redirectTo: back },
    {
      scope: `openid email profile ${GOOGLE_FREEBUSY_SCOPE}`,
      access_type: "offline",
      prompt: "consent",
      include_granted_scopes: "true",
    },
  );
}
