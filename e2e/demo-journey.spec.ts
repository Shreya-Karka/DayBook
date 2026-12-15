import { expect, test } from "@playwright/test";

/**
 * The main journey through the demo account (DB-144). Runs only where the
 * demo sign-in is on (E2E_DEMO=true): the test env and the nightly local
 * build. Adding a ticket runs only against the local build, so the shared
 * demo account on the test env does not fill up with test tickets.
 */
const demoOn = process.env.E2E_DEMO === "true";
const isRemote = Boolean(process.env.E2E_BASE_URL);

test.describe("demo journey", () => {
  test.skip(!demoOn, "Set E2E_DEMO=true where the demo sign-in is switched on.");

  test.beforeEach(async ({ page }) => {
    await page.goto("/signin");
    await page.getByRole("button", { name: "Try the demo" }).click();
    await expect(page).toHaveURL(/\/app\/[^/]+$/);
  });

  test("signing in to the demo opens the ticket list with sample work", async ({ page }) => {
    await expect(page.getByText("Try moving this ticket to Doing")).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Add work" })).toBeVisible();
  });

  test("quick add puts a new ticket on the list", async ({ page }) => {
    test.skip(isRemote, "Writes data, so it runs only against the local build.");
    const title = `Nightly check ${Date.now()}`;
    const box = page.getByRole("textbox", { name: "Add work" });
    await box.fill(title);
    await box.press("Enter");
    await expect(page.getByText(title).first()).toBeVisible();
  });
});
