"use server";

import { signIn, signOut } from "./auth";
import { safeNextPath } from "./redirect";

/**
 * Server actions for signing in and out. Forms call these, so the browser
 * never handles tokens itself.
 */
export async function signInWithGoogle(formData: FormData) {
  await signIn("google", { redirectTo: safeNextPath(formData.get("next")) });
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}
