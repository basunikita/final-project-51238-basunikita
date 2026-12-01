import { expect, type Page, test } from "@playwright/test";
import { addPlace, signedInPage } from "./helpers";

function nameField(page: Page) {
  return page.getByRole("combobox", { name: "Name" });
}

function kindRadio(page: Page, kind: string) {
  return page.getByRole("radio", { name: kind, exact: true });
}

test("picking a suggestion fills in the type and details", async ({ browser }) => {
  const a = await signedInPage(browser, "A");
  await addPlace(a, `Suggest A ${Date.now()}`);
  await a.getByRole("button", { name: "Add item" }).click();
  await nameField(a).fill("mnemo");
  await a.getByRole("option", { name: /^Mnemosyne A5 Spiral/ }).click();

  await expect(nameField(a)).toHaveValue("Mnemosyne A5 Spiral");
  await expect(kindRadio(a, "Notebook")).toBeChecked();
  await expect(a.locator(".summary-line")).toContainText("A5 · Grid · Spiral");
  await a.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    a.locator(".rows .row", { has: a.locator("dt", { hasText: "Size" }) }),
  ).toContainText("A5");
});

test("Down and Enter pick a suggestion without saving, and Escape closes the list", async ({
  browser,
}) => {
  const a = await signedInPage(browser, "A");
  await addPlace(a, `Keys S ${Date.now()}`);
  await a.getByRole("button", { name: "Add item" }).click();
  await nameField(a).fill("pilot g2 0.7");
  await expect(a.getByRole("listbox")).toBeVisible();
  await a.keyboard.press("ArrowDown");
  await a.keyboard.press("Enter");

  await expect(nameField(a)).toHaveValue("Pilot G2 0.7 Black");
  await expect(a.locator("#detail-heading")).toHaveText(/^New item in/);
  await expect(a.locator("[data-item-id]")).toHaveCount(0);

  await nameField(a).press("End");
  await nameField(a).pressSequentially(" x");
  await nameField(a).press("Backspace");
  await nameField(a).press("Backspace");
  await expect(a.getByRole("listbox")).toBeVisible();
  await a.keyboard.press("Escape");
  await expect(a.getByRole("listbox")).toBeHidden();
  await expect(a.locator("#detail-heading")).toHaveText(/^New item in/);
});

test("a type word sets the type until a type is picked", async ({ browser }) => {
  const a = await signedInPage(browser, "A");
  await addPlace(a, `Guess A ${Date.now()}`);
  await a.getByRole("button", { name: "Add item" }).click();
  await nameField(a).fill("blue gel pen");
  await expect(kindRadio(a, "Pen")).toBeChecked();

  await a.locator("label.kind-option").filter({ hasText: /^Pencil$/ }).click();
  await nameField(a).press("End");
  await nameField(a).pressSequentially(" refill");
  await expect(kindRadio(a, "Pencil")).toBeChecked();
});
