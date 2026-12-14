"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { signIn, signOut } from "./auth";
import { startDemoSession } from "./demo";
import { safeNextPath } from "./redirect";
import { isGoogleSignInEnabled } from "./sign-in-options";
import {
  EMAIL_HINT_COOKIE,
  EMAIL_LINK_MAX_AGE,
  isEmailSignInEnabled,
  parseEmail,
} from "./email-link";

/**
 * Server actions for signing in and out. Forms call these, so the browser
 * never handles tokens itself.
 */
export async function signInWithGoogle(formData: FormData) {
  if (!isGoogleSignInEnabled()) redirect("/signin?error=Configuration");
  await signIn("google", { redirectTo: safeNextPath(formData.get("next")) });
}

/** Emails a one-time sign-in link, then Auth.js shows "Check your email". */
export async function signInWithEmail(formData: FormData) {
  const next = safeNextPath(formData.get("next"));
  const back = (error: string) =>
    redirect(`/signin?error=${error}&next=${encodeURIComponent(next)}`);

  if (!isEmailSignInEnabled()) back("Configuration");
  const email = parseEmail(formData.get("email"));
  if (!email) back("EmailInvalid");

  // Remember the address for a few minutes so the next screen can show it.
  (await cookies()).set(EMAIL_HINT_COOKIE, email as string, {
    maxAge: EMAIL_LINK_MAX_AGE,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/signin",
  });
  // Ask for the URL instead of letting Auth.js redirect, so a failed send
  // shows our own message ("couldn't send the email") instead of a generic one.
  const url = await signIn("resend", { email, redirectTo: next, redirect: false });
  if (typeof url !== "string" || new URL(url, "http://local").searchParams.has("error")) {
    back("EmailSignin");
  }
  redirect("/signin/check-email");
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}

/**
 * "Try the demo" (DB-46, test env only). Writes the same session cookie that
 * Auth.js would, so the rest of the app treats the demo person like anyone
 * else. Auth.js uses the __Secure- name on https, so we do too.
 */
export async function signInAsDemo() {
  const started = await startDemoSession();
  if (!started) redirect("/signin");

  const proto = (await headers()).get("x-forwarded-proto")?.split(",")[0]?.trim();
  const secure = proto === "https";
  (await cookies()).set(
    secure ? "__Secure-authjs.session-token" : "authjs.session-token",
    started.sessionToken,
    {
      expires: started.expires,
      httpOnly: true,
      sameSite: "lax",
      secure,
      path: "/",
    },
  );
  redirect(`/app/${started.workspaceId}`);
}
