import { expect, test } from "@playwright/test";

/**
 * Import from Jira (DB-228). Picks a small Jira CSV export in Settings and
 * checks the preview: what will be added and which row can't be read. It
 * stops before Add, so the shared demo workspace keeps the same tickets for
 * every other test. Saving is covered by the import's unit tests.
 */
test.skip(process.env.E2E_DEMO !== "true", "Set E2E_DEMO=true where the demo sign-in is on.");

const EXPORT = [
  "Summary,Issue key,Status,Priority,Due date,Labels",
  "Set up the staging database,IMP-1,In Progress,Highest,15/Jan/27 12:00 AM,infra",
  "Write the release notes,IMP-2,To Do,Low,,",
  ",IMP-3,To Do,Medium,,",
].join("\n");

test("previews a Jira CSV before anything is saved", async ({ page }) => {
  await page.goto("/signin");
  await page.getByRole("button", { name: "Try the demo" }).click();
  await expect(page).toHaveURL(/\/app\/[^/]+$/);
  await page
    .getByRole("navigation", { name: "Screens" })
    .getByRole("link", { name: "Settings", exact: true })
    .click();

  const section = page.getByRole("region", { name: "Import from Jira" });
  await section.getByLabel("Choose a CSV file").setInputFiles({
    name: "jira-export.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(EXPORT),
  });

  await expect(section.getByRole("heading", { name: "2 new tickets to add" })).toBeVisible();
  const first = section.getByRole("row", { name: /IMP-1/ });
  await expect(first).toContainText("Set up the staging database");
  await expect(first).toContainText("Urgent");
  await expect(first).toContainText("Doing");
  await expect(section.getByRole("heading", { name: /1 row can't be read/ })).toBeVisible();
  await expect(section.getByText("It has no summary.")).toBeVisible();
  await expect(section.getByRole("button", { name: "Add 2 tickets" })).toBeEnabled();
});

test("turns down a file that isn't a Jira export", async ({ page }) => {
  await page.goto("/signin");
  await page.getByRole("button", { name: "Try the demo" }).click();
  await expect(page).toHaveURL(/\/app\/[^/]+$/);
  await page
    .getByRole("navigation", { name: "Screens" })
    .getByRole("link", { name: "Settings", exact: true })
    .click();

  const section = page.getByRole("region", { name: "Import from Jira" });
  await section.getByLabel("Choose a CSV file").setInputFiles({
    name: "contacts.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Name,Email\nAda,ada@example.com"),
  });
  await expect(section.getByRole("alert")).toHaveText(
    "That doesn't look like a Jira export. It needs Summary and Issue key columns.",
  );
});
