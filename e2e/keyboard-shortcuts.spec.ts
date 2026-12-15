import { expect, test } from "@playwright/test";

/**
 * Keyboard shortcuts (DB-38). Runs where the demo sign-in is on
 * (E2E_DEMO=true). Nothing here writes data, so it also runs on the test env.
 */
const demoOn = process.env.E2E_DEMO === "true";

test.describe("keyboard shortcuts", () => {
  test.skip(!demoOn, "Set E2E_DEMO=true where the demo sign-in is switched on.");

  test.beforeEach(async ({ page }) => {
    await page.goto("/signin");
    await page.getByRole("button", { name: "Try the demo" }).click();
    await expect(page).toHaveURL(/\/app\/[^/]+$/);
    await expect(page.getByRole("textbox", { name: "Add work" })).toBeVisible();
  });

  test("? shows the list of shortcuts", async ({ page }) => {
    await page.keyboard.press("?");
    const help = page.getByRole("dialog", { name: "Keyboard shortcuts" });
    await expect(help).toBeVisible();
    await expect(help.getByText("Find a ticket")).toBeVisible();
    await expect(help.getByText("Go to the Calendar week")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(help).toBeHidden();
  });

  test("B, W and T switch screens", async ({ page }) => {
    await page.keyboard.press("b");
    await expect(page).toHaveURL(/\/board$/);
    await expect(page.getByRole("heading", { level: 1, name: "Board" })).toBeVisible();

    await page.keyboard.press("w");
    await expect(page).toHaveURL(/\/calendar$/);
    await expect(page.getByRole("radio", { name: "Week" })).toBeChecked();
    await expect(page.locator("[data-day]")).toHaveCount(7);

    // W on the Calendar's Day view goes back to the week.
    await page.getByRole("radio", { name: "Day" }).click();
    await expect(page.locator("[data-day]")).toHaveCount(1);
    await page.keyboard.press("w");
    await expect(page.locator("[data-day]")).toHaveCount(7);

    await page.keyboard.press("t");
    await expect(page).toHaveURL(/\/app\/[^/]+$/);
  });

  test("/ finds a ticket and opens its panel", async ({ page }) => {
    await page.keyboard.press("/");
    const search = page.getByRole("dialog", { name: "Find a ticket" });
    await expect(search).toBeVisible();
    const box = search.getByRole("combobox", { name: "Ticket key or words from the title" });
    await expect(box).toBeFocused();
    await box.fill("note open");
    await expect(
      search.getByRole("option", { name: /Open a ticket and add a note/ }),
    ).toBeVisible();
    await box.press("Enter");
    await expect(search).toBeHidden();
    await expect(
      page.getByRole("dialog", { name: /: Open a ticket and add a note$/ }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\?ticket=[A-Z]+-\d+$/);
  });

  test("letters typed in a box stay in the box", async ({ page }) => {
    const box = page.getByRole("textbox", { name: "Add work" });
    await box.click();
    await page.keyboard.type("bt/");
    await expect(box).toHaveValue("bt/");
    await expect(page).toHaveURL(/\/app\/[^/]+$/);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await box.press("Escape");
    await expect(box).toHaveValue("");
  });

  test("C puts the cursor in the add box, from any screen", async ({ page }) => {
    await page.keyboard.press("b");
    await expect(page).toHaveURL(/\/board$/);
    await page.keyboard.press("c");
    await expect(page).toHaveURL(/\/app\/[^/]+$/);
    await expect(page.getByRole("textbox", { name: "Add work" })).toBeFocused();
  });
});
