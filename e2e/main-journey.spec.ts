import { expect, test } from "@playwright/test";

/**
 * The main journey, start to finish (DB-42): sign in, quick add a ticket,
 * plan it at a suggested free time, move it across the board and finish it.
 * It writes data, so it runs only against the local build with the demo
 * sign-in on (E2E_DEMO=true), which GitHub Actions does on every pull request.
 */
const demoOn = process.env.E2E_DEMO === "true";
const isRemote = Boolean(process.env.E2E_BASE_URL);

test("sign in, add, plan, move on the board and finish a ticket", async ({ page }) => {
  test.skip(!demoOn, "Set E2E_DEMO=true where the demo sign-in is switched on.");
  test.skip(isRemote, "Writes data, so it runs only against the local build.");
  test.setTimeout(60_000);

  // 1. Sign in.
  await page.goto("/signin");
  await page.getByRole("button", { name: "Try the demo" }).click();
  await expect(page).toHaveURL(/\/app\/[^/]+$/);

  // 2. Quick add a ticket with no time yet.
  await page.getByRole("link", { name: "Tickets" }).click();
  await expect(page).toHaveURL(/\/tickets$/);
  const title = `Journey check ${Date.now()}`;
  const box = page.getByRole("textbox", { name: "Add work" });
  await box.fill(title);
  await box.press("Enter");
  // The box clears only once the ticket is saved. Until then the preview
  // under the box shows the same title, and a click there opens nothing.
  await expect(box).toHaveValue("");
  await expect(page.getByText(title).first()).toBeVisible();

  // 3. Plan it at the best suggested free time.
  await page
    .getByRole("button", { name: new RegExp(title) })
    .first()
    .click();
  const panel = page.getByRole("dialog", { name: new RegExp(`: ${title}$`) });
  await expect(panel).toBeVisible();
  const suggestions = panel.getByRole("list", { name: "Suggested times" });
  await expect(suggestions).toBeVisible();
  await suggestions.getByRole("button", { name: "Plan" }).first().click();
  await expect(panel.getByText(/^Planned: /)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();

  // 4. Move it across the board with the keyboard: To do, Doing, Done.
  await page.getByRole("link", { name: "Board" }).click();
  await expect(page).toHaveURL(/\/board$/);
  const column = (name: string) => page.getByRole("region", { name: `${name} column` });
  const card = (name: string) => column(name).getByRole("button", { name: new RegExp(title) });

  await expect(card("To do")).toBeVisible();
  await card("To do").focus();
  await page.keyboard.press("ArrowRight");
  await expect(card("Doing")).toBeVisible();
  await expect(card("Doing")).toBeFocused();

  // 5. Finish it.
  await page.keyboard.press("ArrowRight");
  await expect(card("Done")).toBeVisible();
  await expect(card("To do")).toHaveCount(0);
  await expect(card("Doing")).toHaveCount(0);

  // It stays done after a reload, so the change was saved, not only shown.
  await page.reload();
  await expect(card("Done")).toBeVisible();
});
