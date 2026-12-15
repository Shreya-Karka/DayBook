import { defineConfig, devices } from "@playwright/test";

/**
 * Screenshots of every screen (DB-225), for a before and after of design
 * changes. Not a test suite: it only takes pictures. Run with
 * `npm run screens` against a local build where the demo sign-in is on;
 * the "Screenshots" workflow does this and keeps the pictures in the
 * repository's screenshots branch.
 */
const PORT = Number(process.env.PORT ?? 3100);

export default defineConfig({
  testDir: "./screenshots",
  outputDir: "screenshots-out/results",
  timeout: 60_000,
  retries: 0,
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}` },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    { name: "phone", use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" } },
  ],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
