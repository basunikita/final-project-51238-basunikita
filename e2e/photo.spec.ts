import { expect, type Page, test } from "@playwright/test";
import { addItem, addPlace, jpegBuffer, placeTab, signedInPage } from "./helpers";

// "Add from photo", locally only: the server's fake reader answers by file
// name ("desk.jpg" gives five finds) and allows 5 reads per person per run.
// A uses 4 here and B 2; the endpoint test uses one of B's.
test.skip(Boolean(process.env.E2E_BASE_URL), "photo reads call the real model on the live site");

const PHONE = { viewport: { width: 390, height: 844 } };

function placeName(label: string): string {
  return `${label} ${Date.now() % 100000}`;
}

async function pickPhoto(page: Page, opener: string, name: string, buffer?: Buffer) {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: opener, exact: true }).click();
  await (await chooser).setFiles({ name, mimeType: "image/jpeg", buffer: buffer ?? (await jpegBuffer(page)) });
}

function dialog(page: Page) {
  return page.getByRole("dialog", { name: "From your photo" });
}

test("finds five things, untick one, change How many, pick the place, add them", async ({ browser }) => {
  const page = await signedInPage(browser, "A");
  const place = placeName("Photo drawer");
  await addPlace(page, place);
  const here = placeName("Photo desk");
  await addPlace(page, here);
  await pickPhoto(page, "Add from photo", "desk.jpg");

  const found = dialog(page);
  await expect(found.getByText("Found 5 things")).toBeVisible();
  await expect(found.getByText("Untick anything that's wrong.")).toBeVisible();
  await expect(found.getByRole("checkbox", { name: "Add Blue pen" })).not.toBeChecked();
  await expect(found.locator("li", { hasText: "Blue pen" }).getByText("Not sure which")).toBeVisible();

  await found.getByRole("checkbox", { name: "Add Blackwing 602" }).uncheck();
  await found.getByRole("button", { name: "One more Pilot G2 0.7 Black" }).click();
  await expect(found.getByLabel("How many Pilot G2 0.7 Black")).toHaveValue("3");
  // Picking the place last keeps what was unticked and counted.
  await found.getByLabel("Add to").selectOption({ label: place });
  await expect(found.getByRole("checkbox", { name: "Add Blackwing 602" })).not.toBeChecked();
  await expect(found.getByRole("checkbox", { name: "Add Blue pen" })).not.toBeChecked();
  await expect(found.getByLabel("How many Pilot G2 0.7 Black")).toHaveValue("3");
  await found.getByRole("button", { name: `Add 3 to ${place}` }).click();

  await expect(found).toBeHidden();
  await expect(placeTab(page, place)).toHaveAttribute("aria-selected", "true");
  const list = page.getByRole("region", { name: `Items in ${place}` });
  for (const name of ["Mnemosyne A5 Spiral", "Pilot G2 0.7 Black", "Stabilo Boss Original Yellow"]) {
    await expect(list.locator("[data-item-id]", { hasText: name })).toHaveCount(1);
  }
  await expect(list.locator("[data-item-id]", { hasText: "Blackwing 602" })).toHaveCount(0);
  await expect(list.locator("[data-item-id]", { hasText: "Pilot G2 0.7 Black" })).toContainText("×3");
});

test("Like one here starts unticked, and a save that fails can be tried again", async ({ browser }) => {
  const page = await signedInPage(browser, "A");
  const place = placeName("Photo shelf");
  await addPlace(page, place);
  await addItem(page, "Mnemosyne");
  await pickPhoto(page, "Add from photo", "desk.jpg");

  const found = dialog(page);
  await expect(found.getByText("Found 5 things")).toBeVisible();
  const row = found.locator("li", { hasText: "Mnemosyne A5 Spiral" });
  await expect(row.getByText("Like one here: Mnemosyne", { exact: true })).toBeVisible();
  await expect(found.getByRole("checkbox", { name: "Add Mnemosyne A5 Spiral" })).not.toBeChecked();

  // The save's request never arrives, as when the network drops or a deploy
  // replaces the action.
  await page.route("**/*", (route) =>
    route.request().headers()["next-action"] ? route.abort() : route.continue(),
  );
  await found.getByRole("button", { name: `Add 3 to ${place}` }).click();
  await expect(found.getByText("Couldn't save. Try again.")).toBeVisible();
  await expect(found.getByRole("button", { name: `Add 3 to ${place}` })).toBeEnabled();
});

test("on a phone the footer is in view, and double-pressing Add saves once", async ({ browser }) => {
  const page = await signedInPage(browser, "A", PHONE);
  const place = placeName("Photo bag");
  await addPlace(page, place);
  await pickPhoto(page, "Add from photo", "desk.jpg");

  const add = dialog(page).getByRole("button", { name: `Add 4 to ${place}` });
  await expect(add).toBeInViewport();
  await add.dblclick();

  await expect(dialog(page)).toBeHidden();
  const list = page.getByRole("region", { name: `Items in ${place}` });
  for (const name of ["Mnemosyne A5 Spiral", "Pilot G2 0.7 Black", "Stabilo Boss Original Yellow", "Blackwing 602"]) {
    await expect(list.locator("[data-item-id]", { hasText: name })).toHaveCount(1);
  }
  await page.reload();
  await expect(page.locator("[data-item-id]", { hasText: "Blackwing 602" })).toHaveCount(1);
});

test("a guessed name can be corrected before adding", async ({ browser }) => {
  const page = await signedInPage(browser, "A");
  const place = placeName("Photo tray");
  await addPlace(page, place);
  await pickPhoto(page, "Add from photo", "desk.jpg");

  const found = dialog(page);
  await expect(found.getByText("Found 5 things")).toBeVisible();
  const bluePen = found.getByLabel("Name of Blue pen");
  await expect(bluePen).toHaveValue("Blue pen");
  await bluePen.fill("Clear glitter pen");
  await expect(found.locator("li", { has: bluePen }).getByText("Not sure which")).toHaveCount(0);
  await found.getByRole("checkbox", { name: "Add Blue pen" }).check();

  const pilot = found.getByLabel("Name of Pilot G2 0.7 Black");
  await pilot.fill("");
  await expect(found.getByText("Give the item a name.")).toBeVisible();
  await expect(found.getByRole("button", { name: `Add 5 to ${place}` })).toBeDisabled();
  await pilot.fill("Pilot G2");
  await found.getByRole("button", { name: `Add 5 to ${place}` }).click();

  await expect(found).toBeHidden();
  const list = page.getByRole("region", { name: `Items in ${place}` });
  await expect(list.locator("[data-item-id]", { hasText: "Clear glitter pen" })).toHaveCount(1);
  await expect(list.locator("[data-item-id]", { hasText: "Pilot G2" })).toHaveCount(1);
  await expect(list.locator("[data-item-id]", { hasText: "Blue pen" })).toHaveCount(0);
});

test("nothing found", async ({ browser }) => {
  const page = await signedInPage(browser, "B");
  await addPlace(page, placeName("Photo empty"));
  await pickPhoto(page, "Add from photo", "nothing.jpg");
  await expect(dialog(page).getByText("Couldn't find any stationery in that photo.")).toBeVisible();
  await expect(dialog(page).getByRole("button", { name: "Try another photo" })).toBeVisible();
});

test("couldn't read it", async ({ browser }) => {
  const page = await signedInPage(browser, "B");
  await addPlace(page, placeName("Photo blur"));
  await pickPhoto(page, "Add from photo", "unreadable.jpg");
  await expect(dialog(page).getByText("Couldn't read that photo. Try again.")).toBeVisible();
  await expect(dialog(page).getByRole("button", { name: "Try again" })).toBeVisible();
});

test("a file the browser can't open says it couldn't read it", async ({ browser }) => {
  const page = await signedInPage(browser, "B");
  await addPlace(page, placeName("Photo broken"));
  await pickPhoto(page, "Add from photo", "broken.jpg", Buffer.from("not an image"));
  await expect(dialog(page).getByText("Couldn't read that photo. Try again.")).toBeVisible();
});

test("a session that ended shows Sign in again", async ({ browser }) => {
  const page = await signedInPage(browser, "B");
  await addPlace(page, placeName("Photo late"));
  await page.context().clearCookies();
  await pickPhoto(page, "Add from photo", "desk.jpg");
  await expect(dialog(page).getByRole("link", { name: /Sign in again/ })).toBeVisible();
});

test("the limit says so", async ({ browser }) => {
  const page = await signedInPage(browser, "C");
  // The main screen shows every place; Add from photo is inside one.
  await page.getByRole("tab").first().click();
  await pickPhoto(page, "Add from photo", "nothing.jpg");
  const limit = dialog(page).getByText("That's 50 photos today. You can add more tomorrow.");
  const another = dialog(page).getByRole("button", { name: "Try another photo" });
  // The endpoint test may already have used C's reads in this run.
  for (let read = 0; read < 5; read++) {
    await expect(limit.or(another)).toBeVisible();
    if (await limit.isVisible()) break;
    await pickPhoto(page, "Try another photo", "nothing.jpg");
  }
  await expect(limit).toBeVisible();
});
