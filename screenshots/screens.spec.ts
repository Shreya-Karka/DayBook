import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/**
 * Takes a full-page picture of each screen in light and dark (DB-225).
 * Files land in screenshots-out/png as <device>-<theme>-<screen>.png.
 * Signed-in screens use the demo account, so the build must have the demo
 * sign-in switched on (DEMO_SIGNIN=true on a preview build).
 */
const OUT = "screenshots-out/png";
const THEMES = ["light", "dark"] as const;
const PUBLIC_SCREENS = [
  { name: "01-landing", path: "/" },
  { name: "02-signin", path: "/signin" },
  { name: "03-privacy", path: "/privacy" },
];
const APP_SCREENS = [
  { name: "10-today", path: "" },
  { name: "11-board", path: "/board" },
  { name: "12-calendar", path: "/calendar" },
  { name: "13-tickets", path: "/tickets" },
  { name: "14-review", path: "/review" },
  { name: "16-insights", path: "/review/insights" },
  { name: "15-settings", path: "/settings" },
];

mkdirSync(OUT, { recursive: true });

async function snap(page: Page, device: string, theme: string, name: string) {
  await page.waitForLoadState("networkidle");
  // Let fonts and any entrance animation settle before the picture.
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${device}-${theme}-${name}.png`, fullPage: true });
}

for (const theme of THEMES) {
  test.describe(`${theme} theme`, () => {
    test.use({ colorScheme: theme });

    test("public pages", async ({ page }, info) => {
      for (const screen of PUBLIC_SCREENS) {
        await page.goto(screen.path);
        await snap(page, info.project.name, theme, screen.name);
      }
    });

    test("signed-in screens", async ({ page }, info) => {
      await page.goto("/signin");
      await page.getByRole("button", { name: "Try the demo" }).click();
      await expect(page).toHaveURL(/\/app\/[^/]+$/);
      const home = new URL(page.url()).pathname;
      for (const screen of APP_SCREENS) {
        await page.goto(home + screen.path);
        await snap(page, info.project.name, theme, screen.name);
      }
    });
  });
}
