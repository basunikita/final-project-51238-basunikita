import { expect, type Page, test } from "@playwright/test";
import { jpegBuffer, signedInPage } from "./helpers";

// The photo read, checked at the endpoint. Locally the server's fake reader
// stands in for the model, with a limit of 3 reads per person, so these
// never run against the live site, where they would call the real model.
test.skip(Boolean(process.env.E2E_BASE_URL), "photo reads call the real model on the live site");

const READ = "/api/photo-read";

async function post(page: Page, name: string, origin?: string) {
  const buffer = await jpegBuffer(page);
  return page.request.post(READ, {
    headers: { origin: origin ?? new URL(page.url()).origin },
    multipart: { photo: { name, mimeType: "image/jpeg", buffer } },
  });
}

test("signed out, the read answers 401 session", async ({ browser, baseURL }) => {
  const page = await (await browser.newContext()).newPage();
  await page.goto(baseURL ?? "/");
  const response = await post(page, "desk.jpg");
  expect(response.status()).toBe(401);
  expect(await response.json()).toEqual({ ok: false, problem: "session" });
});

test("a cross-site post is refused with 403 origin", async ({ browser }) => {
  const page = await signedInPage(browser, "A");
  const response = await post(page, "desk.jpg", "https://evil.example");
  expect(response.status()).toBe(403);
  expect(await response.json()).toEqual({ ok: false, problem: "origin" });
});

test("signed in, desk.jpg gives the five finds", async ({ browser }) => {
  const page = await signedInPage(browser, "B");
  const response = await post(page, "desk.jpg");
  expect(response.status()).toBe(200);
  const answer = await response.json();
  expect(answer.ok).toBe(true);
  expect(answer.finds.map((find: { name: string }) => find.name)).toEqual([
    "Mnemosyne A5 Spiral",
    "Pilot G2 0.7 Black",
    "Stabilo Boss Original Yellow",
    "Blackwing 602",
    "Blue pen",
  ]);
});

test("after 3 reads in test mode the next answers 429 limit", async ({ browser }) => {
  const page = await signedInPage(browser, "C");
  for (let read = 0; read < 3; read++) {
    expect((await post(page, "nothing.jpg")).status()).toBe(200);
  }
  const response = await post(page, "nothing.jpg");
  expect(response.status()).toBe(429);
  expect(await response.json()).toEqual({ ok: false, problem: "limit" });
});
