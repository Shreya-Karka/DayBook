import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/**
 * Accessibility scan (DB-159). An axe scan of every screen, in light and dark,
 * on desktop and phone sizes. The run fails on any serious or critical problem
 * against WCAG 2.2 AA. The signed-in screens need the demo sign-in
 * (E2E_DEMO=true). Nothing here writes data, so it also runs on the test env.
 */
const demoOn = process.env.E2E_DEMO === "true";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const BLOCKING = new Set(["serious", "critical"]);

const sizes = [
  { name: "desktop", viewport: { width: 1280, height: 800 }, phone: false },
  { name: "phone", viewport: { width: 390, height: 844 }, phone: true },
] as const;
const themes = ["light", "dark"] as const;

/** Scans the page and returns one readable line per serious or critical problem. */
async function blockingProblems(page: Page) {
  // Let slide and fade animations finish, so colours are read at full strength.
  // Slower phones (Safari on iPhone) need longer than a fixed pause (DB-258).
  // Colour changes also fade (a tab turning lime as you open it). Turn those
  // fades off so axe reads the final colours, not a mix half-way (DB-264).
  await page.addStyleTag({
    content: "*, *::before, *::after { transition: none !important; }",
  });
  await page.waitForTimeout(400);
  await page
    .waitForFunction(
      () =>
        document.getAnimations().every((a) => a.playState !== "running") &&
        [...document.querySelectorAll<HTMLElement>('[role="dialog"]')].every(
          (d) => getComputedStyle(d).opacity === "1",
        ),
      undefined,
      { timeout: 3_000 },
    )
    .catch(() => undefined);
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  return violations
    .filter((v) => BLOCKING.has(v.impact ?? ""))
    .map(
      (v) =>
        `${v.impact} ${v.id}: ${v.help} (${v.nodes.length}x) ` +
        v.nodes
          .slice(0, 3)
          .map((n) => n.target.join(" "))
          .join(" | "),
    );
}

/** Opens a screen from the tabs: the top bar on desktop, the bottom bar on a phone. */
async function openScreen(page: Page, tab: string) {
  await page
    .getByRole("navigation", { name: "Screens" })
    .getByRole("link", { name: tab, exact: true })
    .click();
}

for (const size of sizes) {
  for (const theme of themes) {
    test.describe(`accessibility, ${size.name}, ${theme}`, () => {
      test.use({
        viewport: size.viewport,
        colorScheme: theme,
        ...(size.phone ? { hasTouch: true, isMobile: true } : {}),
      });

      test("landing page", async ({ page }) => {
        await page.goto("/");
        expect(await blockingProblems(page)).toEqual([]);
      });

      test("sign-in page", async ({ page }) => {
        await page.goto("/signin");
        expect(await blockingProblems(page)).toEqual([]);
      });

      test.describe("signed in", () => {
        test.skip(!demoOn, "Set E2E_DEMO=true where the demo sign-in is switched on.");

        test.beforeEach(async ({ page }) => {
          await page.goto("/signin");
          await page.getByRole("button", { name: "Try the demo" }).click();
          await expect(page).toHaveURL(/\/app\/[^/]+$/);
          await expect(page.getByRole("textbox", { name: "Add work" })).toBeVisible();
        });

        test("Today", async ({ page }) => {
          expect(await blockingProblems(page)).toEqual([]);
        });

        for (const screen of [
          { tab: "Tickets", heading: "Tickets" },
          { tab: "Board", heading: "Board" },
          { tab: "Calendar", heading: "Calendar" },
          { tab: "Review", heading: "Weekly review" },
          { tab: "Settings", heading: "Settings" },
        ]) {
          test(screen.tab, async ({ page }) => {
            await openScreen(page, screen.tab);
            await expect(
              page.getByRole("heading", { level: 1, name: screen.heading }),
            ).toBeVisible();
            expect(await blockingProblems(page)).toEqual([]);
          });
        }

        test("Insights", async ({ page }) => {
          await openScreen(page, "Review");
          await page
            .getByRole("navigation", { name: "Review views" })
            .getByRole("link", { name: "Insights" })
            .click();
          await expect(page.getByRole("heading", { level: 1, name: "Insights" })).toBeVisible();
          await expect(page.getByRole("heading", { name: "Planned and done" })).toBeVisible();
          expect(await blockingProblems(page)).toEqual([]);
        });

        test("ticket panel", async ({ page }) => {
          await openScreen(page, "Tickets");
          await page.getByText("Try moving this ticket to Doing").first().click();
          await expect(
            page.getByRole("dialog", { name: /: Try moving this ticket to Doing$/ }),
          ).toBeVisible();
          expect(await blockingProblems(page)).toEqual([]);
        });

        test("new ticket dialog", async ({ page }) => {
          await openScreen(page, "Tickets");
          await page.getByRole("button", { name: "New ticket" }).first().click();
          await expect(page.getByRole("dialog", { name: "New ticket" })).toBeVisible();
          expect(await blockingProblems(page)).toEqual([]);
        });
      });
    });
  }
}
