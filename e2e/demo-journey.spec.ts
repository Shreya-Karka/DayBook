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

  test("signing in to the demo opens Today", async ({ page }) => {
    await expect(
      page.getByRole("heading", { level: 1, name: /^Good (morning|afternoon|evening)/ }),
    ).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Add work" })).toBeVisible();
    // The demo account is shared on the test env, so check the panels, not their contents.
    await expect(page.getByRole("region", { name: "Needs a time" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Needs a decision" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Your week" })).toBeVisible();
  });

  test("the Tickets tab lists every open ticket", async ({ page }) => {
    await page.getByRole("link", { name: "Tickets" }).click();
    await expect(page).toHaveURL(/\/app\/[^/]+\/tickets$/);
    await expect(page.getByRole("heading", { level: 1, name: "Tickets" })).toBeVisible();
    await expect(page.getByText("Try moving this ticket to Doing")).toBeVisible();
  });

  test("the Board tab shows the three columns", async ({ page }) => {
    await page.getByRole("link", { name: "Board" }).click();
    await expect(page).toHaveURL(/\/app\/[^/]+\/board$/);
    await expect(page.getByRole("heading", { level: 1, name: "Board" })).toBeVisible();
    for (const column of ["To do", "Doing", "Done"]) {
      await expect(page.getByRole("region", { name: `${column} column` })).toBeVisible();
    }
    await expect(page.getByRole("group", { name: "Show urgency" })).toBeVisible();
  });

  test("a card moves between columns with the arrow keys", async ({ page }) => {
    test.skip(isRemote, "Writes data, so it runs only against the local build.");
    await page.getByRole("link", { name: "Board" }).click();
    const todo = page.getByRole("region", { name: "To do column" });
    const doing = page.getByRole("region", { name: "Doing column" });
    const card = todo.getByRole("button", { name: /Try moving this ticket to Doing/ });
    await card.focus();
    await page.keyboard.press("ArrowRight");
    const moved = doing.getByRole("button", { name: /Try moving this ticket to Doing/ });
    await expect(moved).toBeVisible();
    await expect(moved).toBeFocused();
    // Put it back so the demo stays the same for the next run.
    await page.keyboard.press("ArrowLeft");
    await expect(
      todo.getByRole("button", { name: /Try moving this ticket to Doing/ }),
    ).toBeVisible();
  });

  test("a ticket has its own link that opens its panel", async ({ page }) => {
    await page.getByRole("link", { name: "Board" }).click();
    const card = page.getByRole("button", { name: /^Open a ticket and add a note/ });
    const panel = page.getByRole("dialog", { name: /: Open a ticket and add a note$/ });

    // Opening puts the ticket in the address and moves focus into the panel.
    await card.click();
    await expect(panel).toBeVisible();
    await expect(page).toHaveURL(/\/board\?ticket=[A-Z]+-\d+$/);
    await expect(panel).toBeFocused();

    // Esc closes it, clears the address and gives focus back to the card.
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(page).toHaveURL(/\/board$/);
    await expect(card).toBeFocused();

    // The link opens the same panel when loaded fresh, as a shared link would.
    await card.click();
    const link = page.url();
    await page.goto(link);
    await expect(panel).toBeVisible();

    // A link to a ticket that isn't there says so instead of failing quietly.
    await page.goto(link.replace(/\?ticket=.*$/, "?ticket=ZZ-999999"));
    await expect(page.getByText(/Couldn't open ZZ-999999/)).toBeVisible();
    await expect(page).toHaveURL(/\/board$/);
  });

  test("the Calendar tab shows the week and the day", async ({ page }) => {
    await page.getByRole("link", { name: "Calendar" }).click();
    await expect(page).toHaveURL(/\/app\/[^/]+\/calendar$/);
    await expect(page.getByRole("heading", { level: 1, name: "Calendar" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "To plan" })).toBeVisible();
    // Phones open on one day, so pick the week first (DB-258).
    await page.getByRole("radio", { name: "Week" }).click();
    await expect(page.locator("[data-day]")).toHaveCount(7);
    await page.getByRole("radio", { name: "Day" }).click();
    await expect(page.locator("[data-day]")).toHaveCount(1);
    await page.getByRole("radio", { name: "Week" }).click();
    await expect(page.locator("[data-day]")).toHaveCount(7);
  });

  test("a planned ticket moves on the calendar with the arrow keys", async ({ page }) => {
    test.skip(isRemote, "Writes data, so it runs only against the local build.");
    const title = `Calendar check ${Date.now()}`;
    const box = page.getByRole("textbox", { name: "Add work" });
    await box.fill(`${title} today 3pm 30m`);
    await box.press("Enter");
    // The box clears only once the ticket is saved. Until then the preview
    // under the box shows the same title, and a click there opens nothing.
    await expect(box).toHaveValue("");
    await expect(page.getByText(title).first()).toBeVisible();

    await page.getByRole("link", { name: "Calendar" }).click();
    const block = page.getByRole("button", { name: new RegExp(`^[A-Z]+-\\d+: ${title},? 3:00`) });
    await expect(block).toBeVisible();
    await block.focus();
    await page.keyboard.press("ArrowDown");
    const moved = page.getByRole("button", { name: new RegExp(`^[A-Z]+-\\d+: ${title},? 3:15`) });
    await expect(moved).toBeVisible();
    await expect(moved).toBeFocused();
  });

  test("quick add puts a new ticket on the list", async ({ page }) => {
    test.skip(isRemote, "Writes data, so it runs only against the local build.");
    await page.getByRole("link", { name: "Tickets" }).click();
    await expect(page).toHaveURL(/\/tickets$/);
    const title = `Nightly check ${Date.now()}`;
    const box = page.getByRole("textbox", { name: "Add work" });
    await box.fill(title);
    await box.press("Enter");
    // The box clears only once the ticket is saved. Until then the preview
    // under the box shows the same title, and a click there opens nothing.
    await expect(box).toHaveValue("");
    await expect(page.getByText(title).first()).toBeVisible();
  });
  test("finishing a repeating ticket adds the next one (DB-199)", async ({ page }) => {
    test.skip(isRemote, "Writes data, so it runs only against the local build.");
    await page.getByRole("link", { name: "Tickets" }).click();
    await expect(page).toHaveURL(/\/tickets$/);
    const title = `Repeat check ${Date.now()}`;
    const box = page.getByRole("textbox", { name: "Add work" });
    await box.fill(`${title} every day`);
    await box.press("Enter");
    // The box clears only once the ticket is saved. Until then the preview
    // under the box shows the same title, and a click there opens nothing.
    await expect(box).toHaveValue("");
    await page.getByText(title).first().click();

    const panel = page.getByRole("dialog", { name: new RegExp(`: ${title}$`) });
    await expect(panel).toBeVisible();
    await expect(panel.getByRole("combobox", { name: "Repeats" })).toHaveValue("DAILY");

    await panel
      .getByRole("radiogroup", { name: "Status" })
      .getByRole("radio", { name: "Done" })
      .click();
    await expect(page.getByText("Done. The next one is on your list.")).toBeVisible();
    await page.keyboard.press("Escape");
    // The finished one and its next copy.
    await expect(page.getByText(title)).toHaveCount(2);
  });

  test("a checklist inside a ticket counts its steps (DB-200)", async ({ page }) => {
    test.skip(isRemote, "Writes data, so it runs only against the local build.");
    await page.getByRole("link", { name: "Tickets" }).click();
    await expect(page).toHaveURL(/\/tickets$/);
    const title = `Checklist check ${Date.now()}`;
    const box = page.getByRole("textbox", { name: "Add work" });
    await box.fill(title);
    await box.press("Enter");
    // The box clears only once the ticket is saved. Until then the preview
    // under the box shows the same title, and a click there opens nothing.
    await expect(box).toHaveValue("");
    await page.getByText(title).first().click();

    const panel = page.getByRole("dialog", { name: new RegExp(`: ${title}$`) });
    const step = panel.getByRole("textbox", { name: "Add a checklist item" });
    for (const text of ["Draft", "Review"]) {
      await step.fill(text);
      await step.press("Enter");
      await expect(panel.getByRole("checkbox", { name: text })).toBeVisible();
    }
    await panel.getByRole("checkbox", { name: "Draft" }).check();
    await expect(panel.getByRole("progressbar", { name: "Checklist progress" })).toHaveAttribute(
      "aria-valuetext",
      "1 of 2 checklist items done",
    );

    await panel.getByRole("button", { name: 'Move "Review" up' }).click();
    await expect(panel.getByRole("checkbox").first()).toHaveAccessibleName("Review");

    await page.keyboard.press("Escape");
    await expect(page.getByText("1 of 2 checklist items done").first()).toBeAttached();
  });

  test("the weekly review shows this week and goes back a week (DB-201)", async ({ page }) => {
    await page
      .getByRole("navigation", { name: "Screens" })
      .getByRole("link", { name: "Review", exact: true })
      .click();
    await expect(page).toHaveURL(/\/review$/);
    await expect(page.getByRole("heading", { level: 1, name: "Weekly review" })).toBeVisible();
    await expect(page.getByText(/^This week, /)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Hours" })).toBeVisible();

    await page.getByRole("button", { name: "Previous week" }).click();
    await expect(page.getByText(/^This week, /)).toHaveCount(0);
    await page.getByRole("button", { name: "This week", exact: true }).click();
    await expect(page.getByText(/^This week, /)).toBeVisible();

    await page.getByRole("button", { name: "Plan open work" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
  });

  test("Insights compares this week with the last one (DB-226)", async ({ page }) => {
    await page
      .getByRole("navigation", { name: "Screens" })
      .getByRole("link", { name: "Review", exact: true })
      .click();
    await page
      .getByRole("navigation", { name: "Review views" })
      .getByRole("link", { name: "Insights" })
      .click();
    await expect(page).toHaveURL(/\/review\/insights$/);
    await expect(page.getByRole("heading", { level: 1, name: "Insights" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Planned and done" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Most moved" })).toBeVisible();
    // Review stays the active screen in the menu while Insights is open.
    await expect(
      page
        .getByRole("navigation", { name: "Screens" })
        .getByRole("link", { name: "Review", exact: true }),
    ).toHaveAttribute("aria-current", "page");

    await page.getByRole("button", { name: "Previous week" }).click();
    await expect(page.getByText(/^This week, /)).toHaveCount(0);
    await page
      .getByRole("navigation", { name: "Review views" })
      .getByRole("link", { name: "Week" })
      .click();
    await expect(page.getByRole("heading", { level: 1, name: "Weekly review" })).toBeVisible();
  });
});
