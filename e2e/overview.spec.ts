import { expect, test } from "@playwright/test";
import { addItem, addPlace, placeTab, signedInPage } from "./helpers";

// The main screen shows every place as a field of colour; picking one opens it,
// and inside a place the same tabs sit in a strip along the top.

function placeName(label: string): string {
  return `${label} ${Date.now() % 100000}`;
}

test("the overview shows each place with its count, and opening one shows its items", async ({ browser }) => {
  const page = await signedInPage(browser, "A");
  const place = placeName("Overview desk");
  await addPlace(page, place);
  await addItem(page, "Mnemosyne");
  const items = page.getByRole("region", { name: `Items in ${place}` });
  await expect(items).toBeVisible();

  await page.getByRole("button", { name: "All places" }).click();
  await expect(page).toHaveURL(/\/inventory$/);
  await expect(items).toHaveCount(0);
  await expect(placeTab(page, place)).toContainText("1 item");

  await placeTab(page, place).click();
  await expect(items).toBeVisible();
  await expect(page.getByRole("button", { name: "All places" })).toBeVisible();
});

test("a reload inside a place stays there, and a fresh visit shows the overview", async ({ browser }) => {
  const page = await signedInPage(browser, "A");
  const place = placeName("Overview shelf");
  await addPlace(page, place);
  const items = page.getByRole("region", { name: `Items in ${place}` });
  await expect(items).toBeVisible();
  await page.reload();
  await expect(items).toBeVisible();

  await page.goto("/inventory");
  await expect(page.getByRole("tablist", { name: "Places" })).toBeVisible();
  await expect(page.getByRole("region", { name: /^Items in / })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "All places" })).toHaveCount(0);
});

test("adding a place from the overview opens it", async ({ browser }) => {
  const page = await signedInPage(browser, "A");
  await page.goto("/inventory");
  await expect(page.getByRole("button", { name: "All places" })).toHaveCount(0);
  const place = placeName("Overview bag");
  await addPlace(page, place);
  await expect(page.getByRole("region", { name: `Items in ${place}` })).toBeVisible();
});

test("on a phone nothing on the overview scrolls sideways", async ({ browser }) => {
  const page = await signedInPage(browser, "A", { viewport: { width: 390, height: 844 } });
  await page.goto("/inventory");
  await expect(page.getByRole("tablist", { name: "Places" })).toBeVisible();
  const sideways = await page.locator("html").evaluate((html) => html.scrollWidth - html.clientWidth);
  expect(sideways).toBe(0);
});
