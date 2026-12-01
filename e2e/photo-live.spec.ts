import { expect, test } from "@playwright/test";
import { signedInPage } from "./helpers";

// One real read on the live site, with a real photo: this calls Claude and
// counts against test user C's 50 a day. It never presses Add, so C's stash
// stays tidy. Run before the demo, which also warms the schema's cache:
// PHOTO_LIVE_FILE=/path/to/photo.jpg E2E_BASE_URL=https://final-project-51238-basunikita.vercel.app npx playwright test e2e/photo-live.spec.ts
const PHOTO = process.env.PHOTO_LIVE_FILE;
test.skip(!PHOTO || !process.env.E2E_BASE_URL, "set PHOTO_LIVE_FILE and E2E_BASE_URL");

test("a real photo is read on the live site", async ({ browser }) => {
  const page = await signedInPage(browser, "C");
  page.on("response", async (response) => {
    if (response.url().endsWith("/api/photo-read")) {
      console.log(`photo-read answered ${response.status()}: ${await response.text()}`);
    }
  });
  // The main screen shows every place; Add from photo is inside one.
  await page.getByRole("tab").first().click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add from photo" }).click();
  await (await chooser).setFiles(PHOTO ?? "");

  const dialog = page.getByRole("dialog", { name: "From your photo" });
  const found = dialog.getByText(/^Found \d+ things?$/);
  const nothing = dialog.getByText("Couldn't find any stationery in that photo.");
  const unreadable = dialog.getByText("Couldn't read that photo. Try again.");
  const started = Date.now();
  await expect(found.or(nothing).or(unreadable)).toBeVisible({ timeout: 60_000 });
  console.log(`answered in ${((Date.now() - started) / 1000).toFixed(1)} s`);
  await expect(unreadable).toBeHidden();

  if (await found.isVisible()) {
    console.log(await found.innerText());
    for (const row of await dialog.locator("li").all()) {
      console.log(`- ${(await row.innerText()).replace(/\s+/g, " ").trim()}`);
    }
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});
