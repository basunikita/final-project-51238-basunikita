import { expect, type Page, test } from "@playwright/test";
import { addPlace, signedInPage } from "./helpers";

async function sideways(page: Page, selector = "html"): Promise<number> {
  return page.locator(selector).evaluate((element) => element.scrollWidth - element.clientWidth);
}

test("nothing scrolls sideways on a phone", async ({ browser }) => {
  const a = await signedInPage(browser, "A", { viewport: { width: 390, height: 844 } });
  const place = `${"W".repeat(27)}${Date.now()}`;
  await addPlace(a, place);

  await a.getByRole("button", { name: "Add item" }).click();
  const name = `${"Mnemosyne Spiral ".repeat(5)}`.slice(0, 80);
  await a.getByLabel("Name", { exact: true }).fill(name);
  await a.keyboard.press("Escape");
  await a.getByRole("button", { name: "Edit details" }).click();
  // The detail rows, not the Type fieldset, which is a group too.
  const groups = await a.locator('[role="group"]').all();
  expect(groups, "a notebook's five detail rows").toHaveLength(5);
  for (const group of groups) {
    await group.getByRole("button").last().click();
  }
  expect(await sideways(a), "the form with every detail picked").toBe(0);
  await a.getByRole("button", { name: "Save", exact: true }).click();
  await expect(a.locator("#detail-heading")).toHaveText(name.trim());

  await a.getByRole("button", { name: "Do I have this?" }).click();
  const dialog = a.getByRole("dialog", { name: "Do I already have this?" });
  await dialog.locator("label.kind-option").filter({ hasText: /^Notebook$/ }).click();
  await expect(dialog.getByRole("list", { name: "What you have like this" })).toBeVisible();
  expect(await sideways(a), "the page behind the check").toBe(0);
  expect(await sideways(a, "dialog[open]"), "the check itself").toBe(0);
});
