import { expect, type Page, test } from "@playwright/test";
import { addPlace, signedInPage } from "./helpers";

function chip(page: Page, detail: string, option: string) {
  return page.getByRole("group", { name: detail }).getByRole("button", { name: option, exact: true });
}

function inspectRow(page: Page, label: string) {
  return page.locator(".rows .row", { has: page.locator("dt", { hasText: label }) });
}

// The type radios are visually hidden inside their tiles, so pick the tile.
function pickKind(page: Page, kind: string) {
  return page.locator("label.kind-option").filter({ hasText: new RegExp(`^${kind}$`) }).click();
}

async function openAddForm(page: Page, name: string) {
  await page.getByRole("button", { name: "Add item" }).click();
  await page.getByLabel("Name", { exact: true }).fill(name);
}

test("an item saved with details and a count keeps them after a reload", async ({ browser }) => {
  const stamp = Date.now();
  const a = await signedInPage(browser, "A");
  await addPlace(a, `Details A ${stamp}`);
  const name = `Notebook D ${stamp}`;
  await openAddForm(a, name);
  await a.getByRole("button", { name: "Edit details" }).click();
  await chip(a, "Size", "A5").click();
  await chip(a, "Ruling", "Grid").click();
  await a.getByRole("button", { name: "One more" }).click();
  await a.getByRole("button", { name: "One more" }).click();
  await expect(a.getByLabel("How many")).toHaveValue("3");
  await a.getByRole("button", { name: "Save", exact: true }).click();

  const row = a.locator("[data-item-id]", { hasText: name });
  for (const when of ["after saving", "after a reload"]) {
    await expect(row, when).toContainText("×3");
    await expect(inspectRow(a, "Size"), when).toContainText("A5");
    await expect(inspectRow(a, "Ruling"), when).toContainText("Grid");
    await expect(inspectRow(a, "How many"), when).toContainText("3");
    if (when === "after saving") await a.reload();
  }
});

test("pressing a picked detail again clears it", async ({ browser }) => {
  const stamp = Date.now();
  const a = await signedInPage(browser, "A");
  await addPlace(a, `Clear A ${stamp}`);
  await openAddForm(a, `Notebook C ${stamp}`);
  await a.getByRole("button", { name: "Edit details" }).click();
  const a5 = chip(a, "Size", "A5");
  await a5.click();
  await expect(a5).toHaveAttribute("aria-pressed", "true");
  await expect(a.locator(".summary-line")).toContainText("A5");
  await a5.click();
  await expect(a5).toHaveAttribute("aria-pressed", "false");
  await expect(a.locator(".summary-line")).toContainText("None yet");
});

test("changing an item's type drops its old details and saves", async ({ browser }) => {
  const stamp = Date.now();
  const a = await signedInPage(browser, "A");
  await addPlace(a, `Retype A ${stamp}`);
  const name = `Pen R ${stamp}`;
  await openAddForm(a, name);
  await pickKind(a, "Pen");
  await a.getByRole("button", { name: "Edit details" }).click();
  await chip(a, "Ink colour", "Black").click();
  await a.getByRole("button", { name: "Save", exact: true }).click();
  await expect(inspectRow(a, "Ink colour")).toContainText("Black");

  await a.getByRole("button", { name: "Edit", exact: true }).click();
  await pickKind(a, "Notebook");
  await a.getByRole("button", { name: "Save", exact: true }).click();
  await expect(a.locator("#detail-heading")).toHaveText(name);
  await expect(a.locator(".card-kind")).toHaveText("Notebook");
  await expect(inspectRow(a, "Ink colour")).toHaveCount(0);
  await expect(a.locator(".error")).toHaveCount(0);
});

test("a How many outside 1 to 99 is refused in the form", async ({ browser }) => {
  const stamp = Date.now();
  const a = await signedInPage(browser, "A");
  await addPlace(a, `Count A ${stamp}`);
  await openAddForm(a, `Pencil Q ${stamp}`);
  const howMany = a.getByLabel("How many");
  for (const value of ["0", "100", "2.5", ""]) {
    await howMany.fill(value);
    await a.getByRole("button", { name: "Save", exact: true }).click();
    await expect(a.getByText("Pick how many, from 1 to 99."), `How many "${value}"`).toBeVisible();
  }
  await expect(a.locator("[data-item-id]")).toHaveCount(0);
});
