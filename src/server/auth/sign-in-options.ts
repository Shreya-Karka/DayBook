/**
 * Which ways to sign in this server offers. Each one is switched on by its
 * own settings, so the app builds and runs before any keys exist: a missing
 * key just hides that button.
 */
type Env = Record<string, string | undefined>;

/** "Continue with Google" needs both Google keys. */
export function isGoogleSignInEnabled(env: Env = process.env) {
  return Boolean(env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET);
}

/**
 * "Try the demo" (DB-46) is for the test env only: it needs DEMO_SIGNIN=true
 * AND a Vercel preview deployment. Vercel sets VERCEL_ENV itself, so turning
 * DEMO_SIGNIN on in production by mistake still does nothing.
 */
export function isDemoSignInEnabled(env: Env = process.env) {
  return env.DEMO_SIGNIN === "true" && env.VERCEL_ENV === "preview";
}
