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
    // A modal dialog covers only the screen, so it's pictured at screen size.
    const shot = async (page: Page, name: string, fullPage = true) => {
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: path.join(dir, `${name}-${viewport.width}.png`),
        fullPage,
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

    if (SHOTS === "after") await afterShots(page, shot);
    await page.context().close();
  }
});

// v2 only: the demo items get their starter details, then the new screens.
async function afterShots(
  page: Page,
  shot: (page: Page, name: string, fullPage?: boolean) => Promise<void>,
) {
  const rowFor = (name: string) => page.locator("[data-item-id]", { hasText: name });
  const detailRow = (label: string) =>
    page.locator(".rows .row", { has: page.locator("dt", { hasText: label }) });

  await placeTab(page, "Bookshelf").click();
  await rowFor("Mnemosyne A5 Spiral").click();
  if ((await detailRow("Size").count()) === 0) {
    for (const item of ITEMS) {
      await placeTab(page, item.place).click();
      await rowFor(item.name).click();
      await page.getByRole("button", { name: "Edit", exact: true }).click();
      const name = page.getByRole("combobox", { name: "Name" });
      await name.fill("");
      await name.pressSequentially(item.name.slice(0, -1));
      await page.getByRole("option", { name: new RegExp(`^${item.name}`) }).first().click();
      if (item.name === "Pilot G2 0.7 Black") await page.getByLabel("How many").fill("3");
      await page.getByRole("button", { name: "Save", exact: true }).click();
      await expect(page.locator("#detail-heading")).toHaveText(item.name);
    }
  }

  await placeTab(page, "Bookshelf").click();
  await rowFor("Mnemosyne A5 Spiral").click();
  await expect(detailRow("Size")).toBeVisible();
  await shot(page, "list-details");

  await placeTab(page, "Work backpack").click();
  await rowFor("Pilot G2 0.7 Black").click();
  await shot(page, "list-pen");

  await page.getByRole("button", { name: "Add item" }).click();
  await page.getByRole("combobox", { name: "Name" }).fill("pilot g2");
  await shot(page, "add-suggestions");
  await page.getByRole("option", { name: /^Pilot G2 0\.7 Black/ }).click();
  await page.getByRole("button", { name: "Edit details" }).click();
  await shot(page, "add-form-details");
  await page.getByRole("button", { name: "Cancel" }).click();

  const check = page.getByRole("dialog", { name: "Do I already have this?" });
  const openCheck = async () => {
    await page.getByRole("button", { name: "Do I have this?" }).click();
    await expect(check).toBeVisible();
  };
  const pickTile = (kind: string) =>
    check.locator("label.kind-option").filter({ hasText: new RegExp(`^${kind}$`) }).click();
  const pickChip = (detail: string, option: string) =>
    check
      .getByRole("group", { name: detail })
      .getByRole("button", { name: option, exact: true })
      .click();

  await openCheck();
  await shot(page, "check-empty-type", false);
  // The shop path: type a few letters and pick the suggestion.
  await check.getByRole("combobox", { name: "Name" }).fill("mnemo");
  await check.getByRole("option", { name: /^Mnemosyne A5 Spiral/ }).click();
  await expect(check.getByRole("list", { name: "What you have like this" })).toBeVisible();
  await shot(page, "check-result", false);
  await page.keyboard.press("Escape");

  // Narrowing by details instead.
  await openCheck();
  await pickTile("Notebook");
  await check.getByRole("button", { name: "Edit details" }).click();
  await pickChip("Size", "A5");
  await expect(check.getByRole("list", { name: "What you have like this" })).toBeVisible();
  await shot(page, "check-details", false);
  await page.keyboard.press("Escape");

  await openCheck();
  await pickTile("Highlighter");
  await check.getByRole("button", { name: "Edit details" }).click();
  await pickChip("Colour", "Purple");
  await expect(check.getByText("Nothing like this yet.")).toBeVisible();
  await shot(page, "check-nothing", false);
  await page.keyboard.press("Escape");
}
