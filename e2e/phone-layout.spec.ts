import { expect, test, type Page } from "@playwright/test";

/**
 * The app on a phone (DB-37): a 390px wide touch screen. Runs where the demo
 * sign-in is on (E2E_DEMO=true). Nothing here writes data, so it also runs
 * against the shared demo account on the test env.
 */
const demoOn = process.env.E2E_DEMO === "true";
const PHONE_WIDTH = 390;

/** True when the page itself scrolls sideways. Boxes that scroll on their own are fine. */
async function pageScrollsSideways(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
}

/**
 * Visible controls smaller than 44px tall. Calendar blocks are left out: their
 * height shows how long the work takes, so a 15 minute block is short on purpose.
 */
async function smallTapTargets(page: Page) {
  return page.evaluate(() => {
    const selector = 'button, a[href], input, select, textarea, [role="radio"]';
    return [...document.querySelectorAll<HTMLElement>(selector)]
      .filter((el) => !el.closest("[data-ticket-block], .sr-only"))
      .filter((el) => {
        const r = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && style.visibility !== "hidden";
      })
      .filter((el) => el.getBoundingClientRect().height < 43.5)
      .map((el) => {
        const name = el.getAttribute("aria-label") ?? el.textContent?.trim() ?? el.tagName;
        return `${el.tagName.toLowerCase()} "${name.slice(0, 40)}" ${Math.round(el.getBoundingClientRect().height)}px`;
      });
  });
}

test.describe("phone layout", () => {
  test.skip(!demoOn, "Set E2E_DEMO=true where the demo sign-in is switched on.");
  test.use({ viewport: { width: PHONE_WIDTH, height: 844 }, hasTouch: true, isMobile: true });

  test.beforeEach(async ({ page }) => {
    await page.goto("/signin");
    await page.getByRole("button", { name: "Try the demo" }).click();
    await expect(page).toHaveURL(/\/app\/[^/]+$/);
  });

  test("the screens are tabs at the bottom", async ({ page }) => {
    const tabs = page.getByRole("navigation", { name: "Screens" });
    await expect(tabs).toBeVisible();
    for (const name of ["Today", "Tickets", "Board", "Calendar", "Review", "Settings"]) {
      await expect(tabs.getByRole("link", { name })).toBeVisible();
    }
    await expect(tabs.getByRole("link", { name: "Today" })).toHaveAttribute("aria-current", "page");

    await tabs.getByRole("link", { name: "Board" }).click();
    await expect(page).toHaveURL(/\/board$/);
    await expect(tabs.getByRole("link", { name: "Board" })).toHaveAttribute("aria-current", "page");
  });

  for (const screen of [
    { tab: "Today", heading: /^Good (morning|afternoon|evening)/ },
    { tab: "Board", heading: "Board" },
    { tab: "Calendar", heading: "Calendar" },
    { tab: "Review", heading: "Weekly review" },
  ]) {
    test(`${screen.tab} fits the screen and its buttons are easy to tap`, async ({ page }) => {
      await page
        .getByRole("navigation", { name: "Screens" })
        .getByRole("link", { name: screen.tab })
        .click();
      await expect(page.getByRole("heading", { level: 1, name: screen.heading })).toBeVisible();
      if (screen.tab === "Calendar") {
        // Phones start on one day.
        await expect(page.getByRole("radio", { name: "Day" })).toBeChecked();
        await expect(page.locator("[data-day]")).toHaveCount(1);
      }
      expect(await pageScrollsSideways(page)).toBe(false);
      expect(await smallTapTargets(page)).toEqual([]);
    });
  }

  test("Insights fits the screen and its buttons are easy to tap", async ({ page }) => {
    await page
      .getByRole("navigation", { name: "Screens" })
      .getByRole("link", { name: "Review" })
      .click();
    await page
      .getByRole("navigation", { name: "Review views" })
      .getByRole("link", { name: "Insights" })
      .click();
    await expect(page.getByRole("heading", { level: 1, name: "Insights" })).toBeVisible();
    expect(await pageScrollsSideways(page)).toBe(false);
    expect(await smallTapTargets(page)).toEqual([]);
  });

  test("touch and hold a card to choose its column", async ({ page }) => {
    await page
      .getByRole("navigation", { name: "Screens" })
      .getByRole("link", { name: "Board" })
      .click();
    // The demo account is shared by every browser test, and the desktop demo
    // test moves "Try moving this ticket to Doing" while this one runs. Use a
    // sample ticket that no test moves, so the two can't clash.
    const card = page
      .getByRole("region", { name: "To do column" })
      .getByRole("button", { name: /^Add a follow-up to a ticket/ });
    await expect(card).toBeVisible();
    const box = await card.boundingBox();
    if (!box) throw new Error("The card has no size.");
    const at = { clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 };

    await card.dispatchEvent("pointerdown", { pointerType: "touch", isPrimary: true, ...at });
    const sheet = page.getByRole("dialog", { name: /^Move [A-Z]+-\d+$/ });
    await expect(sheet).toBeVisible();
    await card.dispatchEvent("pointerup", { pointerType: "touch", isPrimary: true, ...at });

    await expect(sheet.getByRole("button", { name: "To do (here now)" })).toBeDisabled();
    await expect(sheet.getByRole("button", { name: "Move to Doing" })).toBeVisible();
    await expect(sheet.getByRole("button", { name: "Move to Done" })).toBeVisible();

    // Closing it moves nothing.
    await sheet.getByRole("button", { name: "Close" }).click();
    await expect(sheet).toBeHidden();
    await expect(card).toBeVisible();
  });
});
