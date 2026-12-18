import { expect, test } from "@playwright/test";

/**
 * Smoke tests (DB-144): the public pages load and the private ones stay
 * private. They need no account and change no data, so they are safe to run
 * against any site, the test env and production included.
 */

test("health check says the app and the database are up", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.status()).toBe(200);
  expect(await res.json()).toMatchObject({ ok: true, app: "up", database: "up" });
});

test("landing page shows the product and a way to sign in", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Daybook/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  await page.getByRole("link", { name: "Sign in" }).first().click();
  await expect(page).toHaveURL(/\/signin/);
  await expect(page).toHaveTitle(/Sign in/);
});

test("a signed-out visitor to the planner is sent to sign in", async ({ page }) => {
  await page.goto("/app");
  await expect(page).toHaveURL(/\/signin\?next=%2Fapp/);
});

test("the API refuses a signed-out visitor", async ({ request }) => {
  const res = await request.get("/api/workspaces");
  expect(res.status()).toBe(401);
});

test("an unknown page shows the friendly not-found page", async ({ page }) => {
  const res = await page.goto("/this-page-does-not-exist");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "This page isn't here" })).toBeVisible();
});

test("pages say which language they are in, and the language cookie is kept", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");

  // A language the app doesn't have falls back to English, not an error.
  await context.addCookies([{ name: "daybook-locale", value: "xx", url: page.url() }]);
  await page.goto("/signin");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test.describe("in Spanish (DB-163)", () => {
  test.use({ locale: "es-ES" });

  test("a Spanish browser gets the sign-in page in Spanish", async ({ page }) => {
    await page.goto("/signin");
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await expect(page.getByRole("heading", { name: "Inicia sesión en Daybook" })).toBeVisible();
  });

  test("the language menu switches to English and remembers it", async ({ page }) => {
    await page.goto("/signin");
    await page.getByLabel("Idioma").selectOption("en");
    await expect(page.getByRole("heading", { name: "Sign in to Daybook" })).toBeVisible();

    // The choice is kept for the next page, though the browser still asks for Spanish.
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
});

test("privacy policy and terms open without signing in (DB-220)", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Privacy" }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole("heading", { level: 1, name: "Privacy policy" })).toBeVisible();
  await expect(page.getByText(/only for permission to see when you're busy/)).toBeVisible();

  await page.goto("/terms");
  await expect(page.getByRole("heading", { level: 1, name: "Terms of service" })).toBeVisible();
});

test("the sign-in page links to the terms and privacy policy (DB-231)", async ({ page }) => {
  await page.goto("/signin");
  await page.getByRole("link", { name: "Terms", exact: true }).click();
  await expect(page).toHaveURL(/\/terms$/);

  await page.goto("/signin");
  await page.getByRole("link", { name: "Privacy Policy" }).click();
  await expect(page).toHaveURL(/\/privacy$/);
});

test("the sample day on the landing page shows today's date (DB-232)", async ({ page }) => {
  await page.goto("/");
  const today = await page.evaluate(() => {
    const parts = new Intl.DateTimeFormat("en", { weekday: "short", day: "numeric" }).formatToParts(
      new Date(),
    );
    return `${parts.find((p) => p.type === "weekday")?.value} ${parts.find((p) => p.type === "day")?.value}`;
  });
  await expect(page.getByText(`Today · ${today}`)).toBeVisible();
});
