import { defineConfig, devices } from "@playwright/test";

/**
 * Browser tests (DB-144). Two ways to run them:
 *
 * 1. Local build (default): Playwright starts `next start` on PORT and tests
 *    it. This is what `npm run test:e2e` does on a laptop and in CI.
 * 2. A deployed site: set E2E_BASE_URL (for example the test env) and
 *    Playwright tests that address instead, without starting a server.
 *    If the site is behind Vercel's deployment protection, also set
 *    VERCEL_AUTOMATION_BYPASS_SECRET; it is sent as a header, never logged.
 *
 * E2E_DEMO=true turns on the "Try the demo" journey, which needs a site where
 * the demo sign-in is switched on (the test env, or the nightly local build).
 *
 * E2E_ALL_BROWSERS=true (DB-258) also runs every test in Firefox, Safari's
 * engine (WebKit) and on two phones: an iPhone (Safari) and a Pixel (Chrome).
 * Without it only desktop Chrome runs, which keeps pull requests quick.
 */
const PORT = Number(process.env.PORT ?? 3100);
const remoteUrl = process.env.E2E_BASE_URL?.replace(/\/$/, "");
const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
const allBrowsers = process.env.E2E_ALL_BROWSERS === "true";

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  // In CI: annotations on the run page, plus an HTML report saved as a download.
  reporter: process.env.CI
    ? [["github"], ["list"], ["html", { open: "never" }]]
    : [["list"], ["html", { open: "on-failure" }]],
  use: {
    baseURL: remoteUrl ?? `http://localhost:${PORT}`,
    // Browsers run on Chicago time, like the demo person. Otherwise the app
    // follows the runner's UTC clock, and from 6 PM to midnight in Chicago
    // "today" is a different day for the app and for the tests (DB-265).
    timezoneId: "America/Chicago",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    extraHTTPHeaders: bypass
      ? { "x-vercel-protection-bypass": bypass, "x-vercel-set-bypass-cookie": "true" }
      : undefined,
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    ...(allBrowsers
      ? [
          // Firefox has no phone mode, so phone tests run on the two phones instead.
          { name: "firefox", use: { ...devices["Desktop Firefox"] }, grepInvert: /phone/ },
          { name: "webkit", use: { ...devices["Desktop Safari"] } },
          { name: "iphone-safari", use: { ...devices["iPhone 13"] } },
          { name: "android-chrome", use: { ...devices["Pixel 7"] } },
        ]
      : []),
  ],
  webServer: remoteUrl
    ? undefined
    : {
        command: `npx next start -p ${PORT}`,
        url: `http://localhost:${PORT}/api/health`,
        reuseExistingServer: !process.env.CI,
        timeout: 60_000,
      },
});
