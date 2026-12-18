import { expect, test, type Page } from "@playwright/test";

/**
 * The v1.1.1 hotfix, on a phone: pick the exact time a ticket is planned for
 * (DB-217), then press and hold it on the Calendar and slide it to a later
 * time (DB-218). It writes data, so it runs only against the local build with
 * the demo sign-in on (E2E_DEMO=true), which GitHub Actions does on every
 * pull request.
 */
const demoOn = process.env.E2E_DEMO === "true";
const isRemote = Boolean(process.env.E2E_BASE_URL);
const DEMO_TIME_ZONE = "America/Chicago";

/** Today's date as YYYY-MM-DD in the demo user's time zone. */
function todayInDemoZone() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: DEMO_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/**
 * A real touch drag, the way a finger does it: press, rest, slide, lift.
 * Playwright's touchscreen only taps, so this goes through Chrome's own input.
 */
async function touchDrag(page: Page, from: { x: number; y: number }, dy: number) {
  const cdp = await page.context().newCDPSession(page);
  const touch = (
    type: "touchStart" | "touchMove" | "touchEnd",
    points: { x: number; y: number }[],
  ) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: points.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) })),
    });
  await touch("touchStart", [from]);
  await page.waitForTimeout(500); // past the long press
  const steps = 8;
  for (let i = 1; i <= steps; i += 1) {
    await touch("touchMove", [{ x: from.x, y: from.y + (dy * i) / steps }]);
    await page.waitForTimeout(30);
  }
  await touch("touchEnd", []);
  await cdp.detach();
}

test.describe("plan a time and drag on a phone", () => {
  test.skip(!demoOn, "Set E2E_DEMO=true where the demo sign-in is switched on.");
  test.skip(isRemote, "Writes data, so it runs only against the local build.");
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("set 10:00 in the ticket, then drag it to 11:00", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "The touch drag uses Chrome's own input.");
    test.setTimeout(60_000);

    await page.goto("/signin");
    await page.getByRole("button", { name: "Try the demo" }).click();
    await expect(page).toHaveURL(/\/app\/[^/]+$/);

    // 1. Add a ticket and plan it for 10:00 today with the new fields (DB-217).
    const tabs = page.getByRole("navigation", { name: "Screens" });
    await tabs.getByRole("link", { name: "Tickets" }).click();
    await expect(page).toHaveURL(/\/tickets$/);
    const title = `Phone plan ${Date.now()}`;
    const box = page.getByRole("textbox", { name: "Add work" });
    await box.fill(title);
    await box.press("Enter");
    // The box clears only once the ticket is saved. Until then the preview
    // under the box shows the same title, and a click there opens nothing.
    await expect(box).toHaveValue("");
    await page
      .getByRole("button", { name: new RegExp(title) })
      .first()
      .click();
    const panel = page.getByRole("dialog", { name: new RegExp(`: ${title}$`) });
    await expect(panel).toBeVisible();
    await panel.getByLabel("Planned for").fill(todayInDemoZone());
    await panel.getByLabel("Time", { exact: true }).fill("10:00");
    await expect(panel.getByRole("button", { name: "Clear the planned time" })).toBeVisible();
    await expect(panel.getByText(/^Planned: .*10:00/)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();

    // 2. On the Calendar, press and hold the ticket and slide it one hour down (DB-218).
    await tabs.getByRole("link", { name: "Calendar" }).click();
    await expect(page).toHaveURL(/\/calendar$/);
    const block = page.locator("[data-ticket-block]").filter({ hasText: title });
    await expect(block).toContainText(/10:00/);
    await block.evaluate((el) => el.scrollIntoView({ block: "center" }));
    const at = await block.boundingBox();
    expect(at).not.toBeNull();
    // 48px is one hour on the grid. Start near the block's top, away from the resize edge.
    await touchDrag(page, { x: at!.x + at!.width / 2, y: at!.y + 6 }, 48);

    await expect(block).toContainText(/11:00/);
    // A drop is not a tap: the ticket panel stays closed.
    await expect(page.getByRole("dialog", { name: new RegExp(`: ${title}$`) })).toBeHidden();
  });
});
