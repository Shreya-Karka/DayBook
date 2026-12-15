import { expect, test, type Page } from "@playwright/test";

/**
 * Security and speed checks (DB-258). They read pages and change no data, so
 * they are safe on any site, production included.
 *
 * Speed budgets are generous on purpose: they catch a page that suddenly gets
 * slow or heavy, not small changes between runs.
 */
const isRemote = Boolean(process.env.E2E_BASE_URL);
const demoOn = process.env.E2E_DEMO === "true";

const SECURITY_HEADERS = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "DENY",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
};

test.describe("security", () => {
  for (const path of ["/", "/signin", "/privacy", "/api/health"]) {
    test(`${path} sends the security headers and doesn't name the framework`, async ({
      request,
    }) => {
      const res = await request.get(path);
      expect(res.status()).toBe(200);
      const headers = res.headers();
      for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
        expect(headers[name], name).toBe(value);
      }
      expect(headers["x-powered-by"]).toBeUndefined();
      // Deployed sites must be served over HTTPS with HSTS (Vercel adds it).
      if (isRemote) expect(headers["strict-transport-security"]).toContain("max-age=");
    });
  }

  const PRIVATE_APIS: [method: "get" | "post" | "patch" | "delete", path: string][] = [
    ["get", "/api/workspaces"],
    ["get", "/api/workspaces/x/tickets"],
    ["post", "/api/workspaces/x/tickets"],
    ["get", "/api/workspaces/x/insights?week=2026-12-14"],
    ["post", "/api/workspaces/x/import/jira"],
    ["get", "/api/workspaces/x/review?week=2026-12-14"],
    ["post", "/api/workspaces/x/plan"],
    ["patch", "/api/tickets/x"],
    ["delete", "/api/tickets/x"],
    ["patch", "/api/notes/x"],
    ["get", "/api/me/today"],
    ["get", "/api/me/settings"],
    ["patch", "/api/me/settings"],
    ["get", "/api/calendar/status"],
    ["delete", "/api/calendar/connection"],
  ];

  for (const [method, path] of PRIVATE_APIS) {
    test(`${method.toUpperCase()} ${path} refuses a signed-out visitor`, async ({ request }) => {
      const res = await request[method](path, method === "get" ? undefined : { data: {} });
      expect(res.status()).toBe(401);
      // The error says what went wrong without leaking a stack trace.
      const body = await res.text();
      expect(body).not.toMatch(/at .+\.(ts|js):\d+/);
    });
  }

  test("the planner can't be put inside another site's frame", async ({ request }) => {
    const res = await request.get("/signin");
    expect(res.headers()["x-frame-options"]).toBe("DENY");
  });
});

/** How long the page took, read from the browser's own timing. */
async function timing(page: Page) {
  return page.evaluate(() => {
    const [nav] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    const scripts = (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
      .filter((r) => r.initiatorType === "script")
      .reduce((sum, r) => sum + r.transferSize, 0);
    return { ready: nav?.domContentLoadedEventEnd ?? 0, loaded: nav?.loadEventEnd ?? 0, scripts };
  });
}

test.describe("speed", () => {
  // A deployed site may be woken from sleep on the first visit, so it gets more time.
  const READY_MS = isRemote ? 6_000 : 3_000;
  const SCRIPT_BYTES = 400 * 1024;

  for (const path of ["/", "/signin", "/privacy"]) {
    test(`${path} is ready quickly and stays light`, async ({ page, browserName }) => {
      await page.goto(path, { waitUntil: "load" });
      const t = await timing(page);
      test.info().annotations.push({
        type: "timing",
        description: `${path}: ready ${Math.round(t.ready)} ms, loaded ${Math.round(t.loaded)} ms, scripts ${Math.round(t.scripts / 1024)} kB`,
      });
      expect(t.ready).toBeLessThan(READY_MS);
      // Only Chromium reports the bytes sent for each file.
      if (browserName === "chromium") expect(t.scripts).toBeLessThan(SCRIPT_BYTES);
    });
  }

  test("the signed-in screens open quickly", async ({ page }) => {
    test.skip(!demoOn, "Set E2E_DEMO=true where the demo sign-in is switched on.");
    test.skip(isRemote, "Signs in with the demo, so it runs only against the local build.");
    test.setTimeout(60_000);

    await page.goto("/signin");
    await page.getByRole("button", { name: "Try the demo" }).click();
    await expect(page).toHaveURL(/\/app\/[^/]+$/);
    const home = page.url();

    for (const screen of ["tickets", "board", "calendar", "review", "review/insights"]) {
      const start = Date.now();
      await page.goto(`${home}/${screen}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const took = Date.now() - start;
      test.info().annotations.push({ type: "timing", description: `${screen}: ${took} ms` });
      expect(took, screen).toBeLessThan(4_000);
    }
  });
});
