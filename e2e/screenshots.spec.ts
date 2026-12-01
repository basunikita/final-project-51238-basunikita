import fs from "node:fs";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { placeTab, signedInPage } from "./helpers";

// Pictures for docs/what-changed.md, not a test. Run against the live site:
// SCREENSHOTS=before E2E_BASE_URL=https://final-project-51238-basunikita.vercel.app npx playwright test e2e/screenshots.spec.ts
const SHOTS = process.env.SCREENSHOTS;
const VIEWPORTS = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
];

// Test user C's tidy stash. Pencil case stays empty.
const PLACES = ["Bookshelf", "Work backpack", "Home desk"];
const EMPTY_PLACE = "Pencil case";
const ITEMS: { place: string; name: string; kind: string; state?: string }[] = [
  { place: "Bookshelf", name: "Mnemosyne A5 Spiral", kind: "Notebook" },
  { place: "Bookshelf", name: "Leuchtturm1917 A5 Dotted", kind: "Notebook" },
  { place: "Bookshelf", name: "Blackwing 602", kind: "Pencil", state: "In use" },
  { place: "Work backpack", name: "Pilot G2 0.7 Black", kind: "Pen", state: "In use" },
  { place: "Work backpack", name: "Zebra Mildliner", kind: "Highlighter" },
  { place: "Home desk", name: "LAMY Safari", kind: "Pen" },
];

test.skip(!SHOTS, "set SCREENSHOTS=before or after");
test.setTimeout(300_000);

async function seed(page: Page) {
  for (const name of PLACES) {
    await page.getByRole("button", { name: `Add ${name}` }).click();
    await expect(page.getByRole("list", { name: "Your places" }).getByText(name)).toBeVisible();
  }
  await page.getByLabel("Add your own").fill(EMPTY_PLACE);
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("list", { name: "Your places" }).getByText(EMPTY_PLACE)).toBeVisible();
  await page.getByRole("button", { name: "Start logging" }).click();

  for (const item of ITEMS) {
    await placeTab(page, item.place).click();
    await page.getByRole("button", { name: "Add item" }).click();
    await page.getByLabel("Name", { exact: true }).fill(item.name);
    await page.keyboard.press("Escape");
    await page.locator("label.kind-option").filter({ hasText: new RegExp(`^${item.kind}$`) }).click();
    if (item.state) await page.getByLabel("State").selectOption({ label: item.state });
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.locator("[data-item-id]", { hasText: item.name })).toHaveCount(1);
  }
}

test("screenshots", async ({ browser }) => {
  const dir = path.join("docs", "screenshots", SHOTS ?? "");
  fs.mkdirSync(dir, { recursive: true });

  for (const viewport of VIEWPORTS) {
    const shot = async (page: Page, name: string) => {
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: path.join(dir, `${name}-${viewport.width}.png`),
        fullPage: true,
        animations: "disabled",
      });
    };

    const visitor = await (await browser.newContext({ viewport })).newPage();
    await visitor.goto("/");
    await shot(visitor, "home");
    for (const route of ["sign-in", "sign-up"]) {
      await visitor.goto(`/${route}`);
      await expect(visitor.locator(".cl-card, .cl-cardBox").first()).toBeVisible();
      await shot(visitor, route);
    }
    await visitor.context().close();

    const page = await signedInPage(browser, "C", { viewport });
    if (await page.getByRole("heading", { name: "Where does your stash live?" }).isVisible()) {
      await shot(page, "welcome");
      await seed(page);
    }

    await placeTab(page, "Bookshelf").click();
    await page.locator("[data-item-id]", { hasText: "Mnemosyne A5 Spiral" }).click();
    await expect(page.locator("#detail-heading")).toHaveText("Mnemosyne A5 Spiral");
    await shot(page, "list");

    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await shot(page, "edit-form");
    await page.getByRole("button", { name: "Cancel" }).click();

    await page.getByRole("button", { name: "Add item" }).click();
    await shot(page, "add-form");
    await page.getByRole("button", { name: "Cancel" }).click();

    await placeTab(page, EMPTY_PLACE).click();
    await expect(page.getByText("Nothing here yet")).toBeVisible();
    await shot(page, "empty-place");
    await page.context().close();
  }
});
