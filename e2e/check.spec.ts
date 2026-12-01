import { expect, type Page, test } from "@playwright/test";
import { addPlace, signedInPage } from "./helpers";

// Opens Add item and picks a suggestion, leaving the form open.
async function startAddingSuggestion(page: Page, typed: string, option: string) {
  await page.getByRole("button", { name: "Add item" }).click();
  await page.getByRole("combobox", { name: "Name" }).fill(typed);
  await page.getByRole("option", { name: new RegExp(`^${option}`) }).click();
}

async function placeWithOnePilot(page: Page): Promise<string> {
  const place = `Check ${Date.now()}`;
  await addPlace(page, place);
  await startAddingSuggestion(page, "pilot g2 0.7", "Pilot G2 0.7 Black");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator("[data-item-id]")).toHaveCount(1);
  await startAddingSuggestion(page, "pilot g2 0.7", "Pilot G2 0.7 Black");
  // Earlier runs leave Pilot G2s in other places, so check only this place's part.
  await expect(page.locator(".like-this")).toContainText(`1 in ${place}`);
  return place;
}

test("adding one you already have offers to add to it", async ({ browser }) => {
  const a = await signedInPage(browser, "A");
  await placeWithOnePilot(a);
  await a.getByRole("button", { name: "One more" }).click();
  await a.getByRole("button", { name: "Add 2 to that one" }).click();

  const rows = a.locator("[data-item-id]");
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("×3");
  await a.reload();
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("×3");
});

test("Save still makes a separate row", async ({ browser }) => {
  const a = await signedInPage(browser, "A");
  await placeWithOnePilot(a);
  await a.getByRole("button", { name: "Save", exact: true }).click();
  await expect(a.locator("[data-item-id]")).toHaveCount(2);
});

test("double-clicking Add 1 to that one adds one", async ({ browser }) => {
  const a = await signedInPage(browser, "A");
  await placeWithOnePilot(a);
  await a.getByRole("button", { name: "Add 1 to that one" }).dblclick();
  const rows = a.locator("[data-item-id]");
  // Wait for the save before reloading, or the reload cancels it.
  await expect(rows).toContainText("×2");
  await a.reload();
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("×2");
  await expect(rows).not.toContainText("×3");
});

function openCheck(page: Page) {
  return page.getByRole("button", { name: "Do I have this?" }).click();
}

function checkDialog(page: Page) {
  return page.getByRole("dialog", { name: "Do I already have this?" });
}

test("the check finds an item by its details and opens it", async ({ browser }) => {
  const a = await signedInPage(browser, "A");
  const place = `Shop ${Date.now()}`;
  await addPlace(a, place);
  await startAddingSuggestion(a, "mnemo", "Mnemosyne A5 Spiral");
  await a.getByRole("button", { name: "Save", exact: true }).click();
  await expect(a.locator("[data-item-id]")).toHaveCount(1);
  // Look from another tab, as if in a shop.
  await addPlace(a, `Elsewhere ${Date.now()}`);

  await openCheck(a);
  const dialog = checkDialog(a);
  await expect(dialog).toBeVisible();
  await dialog.getByRole("combobox", { name: "Name" }).fill("mnemo");
  await dialog.getByRole("option", { name: /^Mnemosyne A5 Spiral/ }).click();
  await dialog.getByRole("button", { name: new RegExp(place) }).click();

  await expect(dialog).toBeHidden();
  await expect(a.getByRole("tab", { name: new RegExp(`^${place}`) })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(a.locator("#detail-heading")).toHaveText("Mnemosyne A5 Spiral");
});

test("before a type is picked, the check asks for one", async ({ browser }) => {
  const a = await signedInPage(browser, "A");
  await openCheck(a);
  await expect(checkDialog(a).getByText("Pick what you're about to buy.")).toBeVisible();
});

test("nothing like this yet", async ({ browser }) => {
  const a = await signedInPage(browser, "A");
  await openCheck(a);
  const dialog = checkDialog(a);
  await dialog.locator("label.kind-option").filter({ hasText: /^Highlighter$/ }).click();
  await dialog.getByRole("button", { name: "Edit details" }).click();
  for (const [detail, option] of [
    ["Colour", "Purple"],
    ["Tip", "Bullet"],
    ["Highlighter type", "Dry"],
  ]) {
    await dialog
      .getByRole("group", { name: detail })
      .getByRole("button", { name: option, exact: true })
      .click();
  }
  await expect(dialog.getByText("Nothing like this yet.")).toBeVisible();
});

test("Escape closes the suggestions first, then the dialog", async ({ browser }) => {
  const a = await signedInPage(browser, "A");
  await openCheck(a);
  const dialog = checkDialog(a);
  await dialog.getByRole("combobox", { name: "Name" }).fill("mnemo");
  await expect(dialog.getByRole("listbox")).toBeVisible();
  await a.keyboard.press("Escape");
  await expect(dialog.getByRole("listbox")).toBeHidden();
  await expect(dialog).toBeVisible();
  await a.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(a.getByRole("button", { name: "Do I have this?" })).toBeFocused();
});

test("the check finds what you have from a name typed your own way", async ({ browser }) => {
  const a = await signedInPage(browser, "A");
  const place = `Typed ${Date.now()}`;
  await addPlace(a, place);
  await startAddingSuggestion(a, "mnemo", "Mnemosyne A5 Spiral");
  await a.getByRole("button", { name: "Save", exact: true }).click();
  await expect(a.locator("[data-item-id]")).toHaveCount(1);

  await openCheck(a);
  const dialog = checkDialog(a);
  const name = dialog.getByRole("combobox", { name: "Name" });
  const thisPlace = dialog.getByRole("button", { name: new RegExp(place) });
  // No suggestion picked, and a type word that isn't in the item's name.
  await name.fill("mnemosyne spiral notebook");
  await expect(thisPlace).toBeVisible();

  // From a fresh check, no type word at all, so no type is picked: it looks
  // across every type.
  await dialog.getByRole("button", { name: "Close" }).click();
  await openCheck(a);
  await name.fill("mnemosyne a5");
  await expect(dialog.getByRole("radio", { checked: true })).toHaveCount(0);
  await expect(thisPlace).toBeVisible();
});

test("a How many outside 1 to 99 is refused when adding to one you have", async ({ browser }) => {
  const a = await signedInPage(browser, "A");
  await placeWithOnePilot(a);
  const howMany = a.getByLabel("How many");
  for (const value of ["0", "100", "2.5", ""]) {
    await howMany.fill(value);
    await a.getByRole("button", { name: /to that one$/ }).click();
    await expect(a.getByText("Pick how many, from 1 to 99."), `How many "${value}"`).toBeVisible();
  }
  await a.reload();
  await expect(a.locator("[data-item-id]")).toHaveCount(1);
  await expect(a.locator("[data-item-id]")).not.toContainText("×");
});

test("typing a name key by key doesn't get stuck on a type word inside it", async ({ browser }) => {
  const a = await signedInPage(browser, "A");
  const place = `Keyed ${Date.now()}`;
  await addPlace(a, place);
  await startAddingSuggestion(a, "pentel p2", "Pentel P205");
  await a.getByRole("button", { name: "Save", exact: true }).click();
  await expect(a.locator("[data-item-id]")).toHaveCount(1);

  // In the add form, "pen" in "Pentel" mustn't leave the type on Pen.
  await a.getByRole("button", { name: "Add item" }).click();
  await a.getByRole("combobox", { name: "Name" }).pressSequentially("pentel p205");
  await expect(a.getByRole("radio", { name: "Pen", exact: true })).not.toBeChecked();
  await a.getByRole("button", { name: "Cancel" }).click();

  await openCheck(a);
  const dialog = checkDialog(a);
  await dialog.getByRole("combobox", { name: "Name" }).pressSequentially("pentel p205");
  await expect(dialog.getByRole("button", { name: new RegExp(place) })).toBeVisible();
});
