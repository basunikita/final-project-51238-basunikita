import { expect, test } from "@playwright/test";
import { addItem, addPlace, placeTab, signedInPage } from "./helpers";

test("clicking another item with unsaved changes asks first", async ({ browser }) => {
  const stamp = Date.now();
  const a = await signedInPage(browser, "A");
  await addPlace(a, `Unsaved ${stamp}`);
  const first = await addItem(a, `First ${stamp}`);
  const second = await addItem(a, `Second ${stamp}`);

  await a.locator(`[data-item-id="${first}"]`).click();
  await a.getByRole("button", { name: "Edit", exact: true }).click();
  const name = a.getByLabel("Name", { exact: true });
  await name.fill(`First changed ${stamp}`);
  await a.locator(`[data-item-id="${second}"]`).click();
  await expect(a.getByText("Discard your changes?")).toBeVisible();
  await expect(a.getByRole("button", { name: "Keep editing" })).toBeFocused();

  await a.getByRole("button", { name: "Keep editing" }).click();
  await expect(name).toHaveValue(`First changed ${stamp}`);
  await expect(name).toBeFocused();

  await a.locator(`[data-item-id="${second}"]`).click();
  await a.getByRole("button", { name: "Discard", exact: true }).click();
  await expect(a.locator("#detail-heading")).toHaveText(`Second ${stamp}`);
});

test("saving an item deleted in another tab says it changed somewhere else", async ({
  browser,
}) => {
  const stamp = Date.now();
  const a = await signedInPage(browser, "A");
  const placeId = await addPlace(a, `Elsewhere ${stamp}`);
  const itemId = await addItem(a, `Gone ${stamp}`);

  const other = await a.context().newPage();
  await other.goto(`/inventory?place=${placeId}&item=${itemId}`);
  await expect(other.locator("#detail-heading")).toHaveText(`Gone ${stamp}`);

  await a.getByRole("button", { name: "Delete", exact: true }).click();
  await a.locator(".panel").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(a.locator(`[data-item-id="${itemId}"]`)).toHaveCount(0);

  await other.getByRole("button", { name: "Edit", exact: true }).click();
  await other.getByLabel("Name", { exact: true }).fill(`Gone renamed ${stamp}`);
  await other.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    other.getByText("This changed somewhere else. Reload to see the latest."),
  ).toBeVisible();
  await expect(other.getByRole("button", { name: "Reload" })).toBeVisible();
});

test("after the session ends, Sign in again opens in a new tab", async ({ browser }) => {
  const stamp = Date.now();
  const a = await signedInPage(browser, "A");
  await addPlace(a, `Session ${stamp}`);
  await a.getByRole("button", { name: "Add item" }).click();
  await a.getByLabel("Name", { exact: true }).fill(`Typed ${stamp}`);

  // Signing out elsewhere ends the session this tab's next save sends.
  await a.context().clearCookies();
  await a.getByRole("button", { name: "Save", exact: true }).click();
  const link = a.getByRole("link", { name: /Sign in again/ });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(a.getByLabel("Name", { exact: true })).toHaveValue(`Typed ${stamp}`);
});

test("adding a place while a form has unsaved changes keeps the form", async ({ browser }) => {
  const stamp = Date.now();
  const a = await signedInPage(browser, "A");
  await addPlace(a, `Keep form ${stamp}`);
  const itemId = await addItem(a, `Kept ${stamp}`);
  await a.locator(`[data-item-id="${itemId}"]`).click();
  await a.getByRole("button", { name: "Edit", exact: true }).click();
  const name = a.getByLabel("Name", { exact: true });
  await name.fill(`Kept changed ${stamp}`);

  await a.getByRole("button", { name: "Add a place" }).click();
  await a.getByLabel("Name the new place").fill(`Drawer ${stamp}`);
  await a.getByRole("button", { name: "Add place" }).click();
  await expect(placeTab(a, `Drawer ${stamp}`)).toBeVisible();

  await expect(name).toHaveValue(`Kept changed ${stamp}`);
  await expect(a.getByLabel("Place").locator("option", { hasText: `Drawer ${stamp}` })).toHaveCount(1);
});
