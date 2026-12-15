import { expect, test } from "@playwright/test";

/**
 * Installing Daybook on a phone (DB-227): the web app manifest, the service
 * worker, and the "You're offline" page it shows when the connection drops.
 * They need no account and change no data.
 */

test("the manifest lets a phone install Daybook full screen", async ({ request }) => {
  const res = await request.get("/manifest.webmanifest");
  expect(res.status()).toBe(200);
  const manifest = await res.json();
  expect(manifest).toMatchObject({ name: "Daybook", display: "standalone", start_url: "/app" });
  expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(["192x192", "512x512"]);
});

test("the service worker is always checked for a newer version", async ({ request }) => {
  const res = await request.get("/sw.js");
  expect(res.status()).toBe(200);
  expect(res.headers()["cache-control"]).toContain("no-cache");
});

test("with no connection, pages show a clear offline message", async ({ page, context }) => {
  await page.goto("/");
  // The worker installs on the first visit; wait until it controls the page.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve) =>
        navigator.serviceWorker.addEventListener("controllerchange", resolve, { once: true }),
      );
    }
  });

  await context.setOffline(true);
  await page.goto("/privacy").catch(() => undefined);
  await expect(page.getByRole("heading", { name: "You're offline" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();

  await context.setOffline(false);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "Privacy policy" })).toBeVisible();
});

test("the service worker keeps no pages or API answers", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.goto("/privacy");
  const cached = await page.evaluate(async () => {
    const urls: string[] = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const req of await cache.keys()) urls.push(new URL(req.url).pathname);
    }
    return urls;
  });
  expect(cached.length).toBeGreaterThan(0);
  for (const path of cached) {
    expect(path.startsWith("/_next/static/") || path.startsWith("/icons/")).toBe(true);
  }
});
