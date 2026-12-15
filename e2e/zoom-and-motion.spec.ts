import { expect, test, type Page } from "@playwright/test";

/**
 * Zoom and reduced motion (DB-160).
 *
 * - 320px wide is what a 1280px laptop shows at 400% zoom, and what a 640px
 *   window shows at 200%. No screen may scroll sideways there (WCAG 1.4.10).
 * - When the device asks for reduced motion, the ticket panel appears in
 *   place instead of sliding in.
 *
 * Signed-in screens need the demo sign-in (E2E_DEMO=true). Nothing here
 * writes data.
 */
const demoOn = process.env.E2E_DEMO === "true";

/** True when the page itself scrolls sideways. Boxes that scroll on their own are fine. */
async function pageScrollsSideways(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
}

async function signInDemo(page: Page) {
  await page.goto("/signin");
  await page.getByRole("button", { name: "Try the demo" }).click();
  await expect(page).toHaveURL(/\/app\/[^/]+$/);
  await expect(page.getByRole("textbox", { name: "Add work" })).toBeVisible();
}

async function openScreen(page: Page, tab: string) {
  await page
    .getByRole("navigation", { name: "Screens" })
    .getByRole("link", { name: tab, exact: true })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: tab })).toBeVisible();
}

test.describe("320px wide (400% zoom)", () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const path of ["/", "/signin"]) {
    test(`public page ${path} does not scroll sideways`, async ({ page }) => {
      await page.goto(path);
      expect(await pageScrollsSideways(page)).toBe(false);
    });
  }

  test.describe("signed in", () => {
    test.skip(!demoOn, "Set E2E_DEMO=true where the demo sign-in is switched on.");
    test.beforeEach(async ({ page }) => signInDemo(page));

    test("Today does not scroll sideways", async ({ page }) => {
      expect(await pageScrollsSideways(page)).toBe(false);
    });

    for (const tab of ["Tickets", "Board", "Calendar", "Settings"]) {
      test(`${tab} does not scroll sideways`, async ({ page }) => {
        await openScreen(page, tab);
        expect(await pageScrollsSideways(page)).toBe(false);
      });
    }
  });
});

test.describe("reduced motion", () => {
  test.skip(!demoOn, "Set E2E_DEMO=true where the demo sign-in is switched on.");
  test.use({ viewport: { width: 1280, height: 800 } });

  test("the ticket panel appears without sliding in", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await signInDemo(page);
    await openScreen(page, "Tickets");
    await page.getByText("Try moving this ticket to Doing").first().click();
    const panel = page.getByRole("dialog", { name: /Try moving this ticket to Doing/ });
    await expect(panel).toBeVisible();
    const transform = await panel.evaluate((el) => getComputedStyle(el).transform);
    expect(["none", "matrix(1, 0, 0, 1, 0, 0)"]).toContain(transform);
  });
});
