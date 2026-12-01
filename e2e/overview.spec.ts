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

test("Change look sets a place's drawing and colour, and they stick", async ({ browser }) => {
  const page = await signedInPage(browser, "A");
  const place = placeName("Look shelf");
  await addPlace(page, place);
  const band = page.locator(".place-band");
  await expect(band).toHaveAttribute("data-art", "shelf");
  await expect(band).toHaveAttribute("data-colour", "mint");

  await page.getByRole("button", { name: `Options for ${place}` }).click();
  await page.getByRole("button", { name: "Change look" }).click();
  await page.getByRole("group", { name: "Drawing" }).getByRole("button", { name: "Backpack", exact: true }).click();
  await page.getByRole("group", { name: "Colour" }).getByRole("button", { name: "Blue", exact: true }).click();
  // The band shows the look while you choose.
  await expect(band).toHaveAttribute("data-art", "backpack");
  await expect(band).toHaveAttribute("data-colour", "sky");
  await page.getByRole("button", { name: "Save look" }).click();
  await expect(page.getByRole("group", { name: "Colour" })).toHaveCount(0);

  await page.reload();
  await expect(band).toHaveAttribute("data-art", "backpack");
  await expect(band).toHaveAttribute("data-colour", "sky");
  await page.getByRole("button", { name: "All places" }).click();
  await expect(placeTab(page, place)).toHaveAttribute("data-colour", "sky");
});

test("Cancel in Change look puts the look back", async ({ browser }) => {
  const page = await signedInPage(browser, "A");
  const place = placeName("Look desk");
  await addPlace(page, place);
  const band = page.locator(".place-band");
  await page.getByRole("button", { name: `Options for ${place}` }).click();
  await page.getByRole("button", { name: "Change look" }).click();
  await page.getByRole("group", { name: "Drawing" }).getByRole("button", { name: "Pouch", exact: true }).click();
  await expect(band).toHaveAttribute("data-art", "pouch");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(band).toHaveAttribute("data-art", "desk");
  await expect(band).toHaveAttribute("data-colour", "butter");
});

test("on a phone nothing on the overview scrolls sideways", async ({ browser }) => {
  const page = await signedInPage(browser, "A", { viewport: { width: 390, height: 844 } });
  await page.goto("/inventory");
  await expect(page.getByRole("tablist", { name: "Places" })).toBeVisible();
  const sideways = await page.locator("html").evaluate((html) => html.scrollWidth - html.clientWidth);
  expect(sideways).toBe(0);
});

// WCAG AA: small text needs 4.5:1 against its background.
test("every field's count line is readable on its colour", async ({ browser }) => {
  const page = await signedInPage(browser, "C");
  await page.goto("/inventory");
  await expect(page.locator(".place-field").first()).toBeVisible();
  const ratios = await page.locator(".place-field").evaluateAll((fields) => {
    const luminance = (css: string) => {
      const [r, g, b] = (css.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map((v) => {
        const c = Number(v) / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    return fields.map((field) => {
      const count = field.querySelector(".place-field-count");
      const text = luminance(getComputedStyle(count as Element).color);
      const back = luminance(getComputedStyle(field).backgroundColor);
      return (Math.max(text, back) + 0.05) / (Math.min(text, back) + 0.05);
    });
  });
  for (const ratio of ratios) expect(ratio).toBeGreaterThanOrEqual(4.5);
});

test("on a phone, All places is big enough to tap", async ({ browser }) => {
  const page = await signedInPage(browser, "A", { viewport: { width: 390, height: 844 } });
  await addPlace(page, placeName("Overview tray"));
  const back = await page.getByRole("button", { name: "All places" }).boundingBox();
  expect(back?.height ?? 0).toBeGreaterThanOrEqual(24);
});
