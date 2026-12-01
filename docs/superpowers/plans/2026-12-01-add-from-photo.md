# Add from photo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A place's tab gets **Add from photo**: take or pick a photo, check the list of what Claude found, and add the ticked ones to a place in one save.

**Architecture:**
- **Pure logic** lives in `lib/photo.ts`, tested by `node --test`: the answer schema, cleaning the model's answer, Like one here, the origin check, the limit, re-checking what the browser sends back, and the fake answers for e2e.
- **The read** is a route handler, `POST /api/photo-read`. It checks the origin, the session, the size and the daily count, then calls Claude with structured output, or the fake reader in Playwright runs.
- **The save** is a new server action, `addItems`, that inserts every row in one statement.
- **The UI** is a new client component, `PhotoDialog.tsx`, opened from `ItemList`.

**Tech Stack:** Next.js 16.4.2 (App Router, `cacheComponents`), React 19.3, Clerk 7.9.18, Supabase JS 2.118 with RLS, `@anthropic-ai/sdk` (new), Playwright 1.64.1, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-01-add-from-photo-design.md` (approved by Nikita, December 1, 2026).

## Global Constraints

- **Timing:** live and working on the live site by 2 PM today. If not, it stays out of the demo.
- **Cut order** if time runs short:
  1. the place picker (always the current tab)
  2. Like one here
  3. the full design pass, keeping the main state at 390 and 1440 px
- **Never cut:** the server's checks on the model's answer, the daily limit, the token cap, or the
  security pass update.
- **Model:** `claude-opus-5-5`, effort `low`, with the server-side refusal fallback
  (`fallbacks: "default"` with beta `server-side-fallback-2026-07-01`). Structured output goes in
  `output_config.format`.
- **SDK:** read `typescript/claude-api/README.md` and the structured-output part of `tool-use.md` in
  the claude-api skill before writing the call. Never guess SDK names.
- **The key:** `ANTHROPIC_API_KEY` is server-only. Nikita writes it into `.env.local` and Vercel. Never
  read, print or search a `.env` file.
- **Limits:**
  - 50 reads per person per rolling 24 hours (`PHOTO_DAILY_LIMIT = 50`)
  - at most 30 finds (`PHOTO_MAX_FINDS = 30`)
  - a photo of at most 3 MB after shrinking (`PHOTO_MAX_BYTES`)
  - a long edge of at most 2000 px
  - a fixed `max_tokens` cap of 8000
  - a model timeout of 45 s
- **Copy, verbatim from the spec:**
  - the button: "Add from photo"
  - the dialog title: "From your photo"
  - "Reading your photo…"
  - "Found N things" ("Found 1 thing"), with "Untick anything that's wrong."
  - "Couldn't find any stationery in that photo." with "Try another photo"
  - "Couldn't read that photo. Try again." with "Try again"
  - "That's 50 photos today. You can add more tomorrow."
  - the badges "Not sure which" and "Like one here: {name}"
  - "Add to", and "Add N to {place}"
  - "Retake"
- **Rules from AGENTS.md:**
  - Queries never filter by `user_id`; row-level security does that.
  - `lib/` uses erasable TypeScript only, and imports with the `.ts` extension.
  - Read `node_modules/next/dist/docs/` before writing the route handler.
  - Install through IMC's mirror with per-command settings, then rewrite the lockfile to
    registry.npmjs.org, so `grep -c imc-npm-proxy package-lock.json` prints 0.
  - Pin exact versions, as `package.json` does.
- **Live e2e:** photo tests are skipped when `E2E_BASE_URL` is set, so a live run never calls the
  real model. The one live read is its own step (Task 4).
- **Fake mode:** `E2E_FAKE_PHOTO_READER=1`, set only in Playwright's `webServer.env`.

## Review Focus

1. **A file the browser can't decode** (a HEIC on desktop Chrome, a corrupt file) should show
   "Couldn't read that photo. Try again.", not crash or hang. The test is in Task 3.
2. **Double-pressing Add** should save the rows once. The test is in Task 3.
3. **A tampered save:** the browser sends back finds edited to a bad type, How many 500, 31 rows or
   0 rows. The server should refuse them and save nothing. The test is in Task 1, on
   `checkFindDrafts`.
4. **A session that ends mid-flow** should show "Sign in again" in the dialog. The test is in Task 3.
5. **A cross-site POST to `/api/photo-read`** should be refused before any count or model call. The
   test is in Task 2.

---

### Task 1: The photo logic in `lib/photo.ts`

**Files:**
- Create: `lib/photo.ts`
- Test: `tests/photo.test.mjs`

**Interfaces:**
- Consumes (from `lib/inventory.ts`):
  - `KINDS`, `DETAILS`, `type Kind`, `type Details`, `type Item`, `type ItemInput`, `type Fail`
  - `detailsForKind`, `checkItemName`, `checkItemInput`, `nameWords`, `startsWords`
  - `PRODUCTS` from `lib/products.ts`
- Produces:
  - `PHOTO_DAILY_LIMIT = 50`, `PHOTO_MAX_FINDS = 30`, `PHOTO_MAX_BYTES = 3 * 1024 * 1024`,
    `PHOTO_LONG_EDGE = 2000`, `FAKE_DAILY_LIMIT = 3`
  - `type Find = { kind: Kind; name: string; details: Details; quantity: number; sure: boolean }`
  - `type FindDraft = { kind: Kind; name: string; details: Details; quantity: number }`
  - `type ReadProblem = "session" | "origin" | "limit" | "unreadable" | "too_big"`
  - `type ReadAnswer = { ok: true; finds: Find[] } | { ok: false; problem: ReadProblem }`
  - `photoAnswerSchema(): object`, the JSON schema for `output_config.format`
  - `photoPrompt(): string`, listing the types, each type's detail options and the starter
    product names, with the spec's rules on names, details, counting, `sure` and non-stationery
  - `cleanFinds(raw: unknown): Find[]`
  - `likeOneHere(find: { kind: Kind; name: string }, items: Item[], placeId: number): Item | null`
  - `sameOrigin(origin: string | null, host: string | null): boolean`
  - `limitReached(count: number, limit: number): boolean`
  - `checkFindDrafts(placeId: number, raw: unknown): { ok: true; value: ItemInput[] } | Fail`
  - `fakeFinds(fileName: string): Find[] | "unreadable"`

- [ ] **Step 1: Write the failing tests in `tests/photo.test.mjs`**

```js
import assert from "node:assert/strict";
import test from "node:test";
import { DETAILS, KINDS } from "../lib/inventory.ts";
import {
  checkFindDrafts, cleanFinds, fakeFinds, likeOneHere, limitReached,
  PHOTO_DAILY_LIMIT, PHOTO_MAX_FINDS, photoAnswerSchema, sameOrigin,
} from "../lib/photo.ts";

const item = (over) => ({ id: 1, placeId: 7, name: "Pilot G2", kind: "pen", state: "unused",
  details: {}, quantity: 1, createdAt: "2026-12-01T00:00:00Z", ...over });
const find = (over) => ({ kind: "pen", name: "Pilot G2 0.7 Black", details: {}, quantity: 1, sure: true, ...over });

test("the schema allows only the four types and every detail key with its values", () => {
  const s = photoAnswerSchema();
  const f = s.properties.items.items;
  assert.deepEqual(f.properties.kind.enum, [...KINDS]);
  assert.equal(s.properties.items.maxItems, PHOTO_MAX_FINDS);
  for (const kind of KINDS) for (const spec of DETAILS[kind]) {
    assert.deepEqual(f.properties.details.properties[spec.key].enum, spec.options.map((o) => o.value));
  }
  assert.equal(f.properties.details.additionalProperties, false);
  assert.equal(f.additionalProperties, false);
});

test("cleanFinds drops unknown types and bad names, and keeps only details for the type", () => {
  const out = cleanFinds({ items: [
    find({ kind: "spaceship" }),
    find({ name: "   " }),
    find({ name: "x".repeat(81) }),
    find({ kind: "pen", details: { size: "a5", penType: "gel" } }),
  ] });
  assert.equal(out.length, 1);
  assert.deepEqual(out[0].details, { penType: "gel" });
});

test("cleanFinds sets a How many outside 1 to 99 to 1, and a missing sure to false", () => {
  const out = cleanFinds({ items: [find({ quantity: 0 }), find({ quantity: 100 }), find({ quantity: 1.5 }), find({ sure: "yes" })] });
  assert.deepEqual(out.map((f) => f.quantity), [1, 1, 1, 1]);
  assert.equal(out[3].sure, false);
});

test("cleanFinds keeps at most 30 finds, and gives [] for an answer that isn't a list", () => {
  assert.equal(cleanFinds({ items: Array.from({ length: 40 }, () => find()) }).length, 30);
  assert.deepEqual(cleanFinds(null), []);
  assert.deepEqual(cleanFinds({ items: "pens" }), []);
});

test("Like one here matches names either way round, in the same place and type", () => {
  assert.equal(likeOneHere(find(), [item()], 7)?.id, 1);
  assert.equal(likeOneHere(find({ name: "Pilot G2" }), [item({ name: "Pilot G2 0.7 Black" })], 7)?.id, 1);
  assert.equal(likeOneHere(find(), [item({ placeId: 8 })], 7), null);
  assert.equal(likeOneHere(find({ kind: "pencil" }), [item()], 7), null);
});

test("Like one here counts an item in use but not one used up", () => {
  assert.equal(likeOneHere(find(), [item({ state: "in_use" })], 7)?.id, 1);
  assert.equal(likeOneHere(find(), [item({ state: "used_up" })], 7), null);
});

test("sameOrigin accepts only the app's own host", () => {
  assert.equal(sameOrigin("https://final-project-51238-basunikita.vercel.app", "final-project-51238-basunikita.vercel.app"), true);
  assert.equal(sameOrigin("http://localhost:3100", "localhost:3100"), true);
  assert.equal(sameOrigin("https://evil.example", "final-project-51238-basunikita.vercel.app"), false);
  assert.equal(sameOrigin(null, "localhost:3100"), false);
  assert.equal(sameOrigin("not a url", "localhost:3100"), false);
});

test("the limit is reached at 50 reads", () => {
  assert.equal(PHOTO_DAILY_LIMIT, 50);
  assert.equal(limitReached(49, PHOTO_DAILY_LIMIT), false);
  assert.equal(limitReached(50, PHOTO_DAILY_LIMIT), true);
});

test("checkFindDrafts refuses a tampered save and passes a good one through as unused items", () => {
  const good = { kind: "pen", name: "Pilot G2", details: { penType: "gel" }, quantity: 2 };
  const ok = checkFindDrafts(7, [good]);
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.value, [{ placeId: 7, name: "Pilot G2", kind: "pen", state: "unused", details: { penType: "gel" }, quantity: 2 }]);
  assert.equal(checkFindDrafts(7, []).ok, false);
  assert.equal(checkFindDrafts(7, Array.from({ length: 31 }, () => good)).ok, false);
  assert.equal(checkFindDrafts(7, [{ ...good, kind: "spaceship" }]).ok, false);
  assert.equal(checkFindDrafts(7, [{ ...good, quantity: 500 }]).ok, false);
  assert.equal(checkFindDrafts(7, "rows").ok, false);
});

test("the fake reader answers by file name", () => {
  assert.equal(fakeFinds("desk.jpg").length, 5);
  assert.equal(fakeFinds("desk.jpg").filter((f) => !f.sure).length, 1);
  assert.deepEqual(fakeFinds("nothing.jpg"), []);
  assert.equal(fakeFinds("unreadable.jpg"), "unreadable");
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `node --test tests/photo.test.mjs`
Expected: FAIL, because `lib/photo.ts` doesn't exist.

- [ ] **Step 3: Implement `lib/photo.ts` with the Interfaces above**

- **Schema:**
  - top level: `{ type: "object", properties: { items: { type: "array", maxItems: 30, items: {...} } }, required: ["items"], additionalProperties: false }`
  - each find: `kind` (enum `KINDS`), `name` (string), `details` (an object with one optional
    enum property per `DETAILS` key, `additionalProperties: false`), `quantity` (integer), `sure`
    (boolean), all required except inside `details`
- **`cleanFinds`:** uses `checkItemName` for names and `detailsForKind` for details.
- **`likeOneHere`:** matches when `startsWords(nameWords(a), b) || startsWords(nameWords(b), a)`.
- **`checkFindDrafts`:** refuses 0 rows or more than `PHOTO_MAX_FINDS`. It runs each row through
  `checkItemInput({ placeId, state: "unused", ...row })` and returns the first failure.
- **`fakeFinds("desk.jpg")`** returns the mockup's five finds, as `Find` values with slugs from
  `DETAILS`:
  - Mnemosyne A5 Spiral (notebook, A5 · Grid · Spiral) ×1
  - Pilot G2 0.7 Black (pen, gel · medium · black) ×2
  - Stabilo Boss Original Yellow (highlighter, yellow) ×1
  - Blackwing 602 (pencil) ×1
  - Blue pen (pen), with `sure: false`
- **`sameOrigin`:** parses with `new URL`, returns false on any error, and compares `.host` to
  `host`.

- [ ] **Step 4: Run the tests to see them pass, then the whole suite**

Run: `node --test tests/photo.test.mjs && npm test && npm run lint`
Expected: all pass, with the 59 existing tests plus the new ones.

- [ ] **Step 5: Commit (only with Nikita's go-ahead)**

```bash
git add lib/photo.ts tests/photo.test.mjs
git commit -m "Photo: schema, answer checks and Like one here"
```

---

### Task 2: The table, the read and the save

**Files:**
- Create: `supabase/migrations/20261201100000_create_photo_reads.sql`
- Create: `app/api/photo-read/route.ts`
- Create: `app/api/photo-read/reader.ts`, the real reader using the SDK (server-only)
- Modify: `app/inventory/actions.ts` (add `addItems`)
- Modify: `playwright.config.ts` (`webServer.env`)
- Modify: `package.json`, `package-lock.json` (`@anthropic-ai/sdk`, exact version)
- Test: `e2e/photo-read.spec.ts`

**Interfaces:**
- Consumes: everything Task 1 produces.
- Produces:
  - `POST /api/photo-read` takes multipart form data with field `photo` (a JPEG `Blob` with a file
    name). It answers with a `ReadAnswer` as JSON. The status is 200 for ok, 401 for session, 403
    for origin, 413 for too_big, 429 for limit, and 502 for unreadable.
  - `addItems(placeId: number, drafts: FindDraft[]): Promise<{ ok: true; items: Item[] } | Fail>`
    in `app/inventory/actions.ts`.

- [ ] **Step 1: Write the migration**

`photo_reads`:
- `id bigint generated always as identity primary key`
- `user_id text not null default (auth.jwt() ->> 'sub')`
- `created_at timestamptz not null default now()`
- index on `(user_id, created_at)`

Row-level security is on, with policies "People can read their own photo reads" (select) and
"People can record their own photo reads" (insert), both `to authenticated`, on
`(select auth.jwt() ->> 'sub') = user_id`. Then:
- `revoke all on table public.photo_reads from anon;`
- `revoke truncate, references, trigger, update, delete on table public.photo_reads from authenticated;`

Comment it in the style of the existing migrations.

- [ ] **Step 2: Hand the SQL to Nikita to run in Supabase's SQL editor, and carry on**

Fake mode doesn't touch the table, so e2e doesn't wait for it. The live read in Task 4 does.

- [ ] **Step 3: Install the SDK through IMC's mirror and fix the lockfile**

Run:
```bash
npm_config_registry=https://imc-npm-proxy.trading.imc.intra/repository/npm-proxy/ NODE_USE_SYSTEM_CA=1 npm install --save-exact @anthropic-ai/sdk
sed -i '' 's#https://imc-npm-proxy.trading.imc.intra/repository/npm-proxy/#https://registry.npmjs.org/#g' package-lock.json
grep -c 'imc-npm-proxy' package-lock.json
```
Expected: the last command prints `0`.

- [ ] **Step 4: Write the failing e2e test `e2e/photo-read.spec.ts`**

Skip the whole file when `E2E_BASE_URL` is set. Make a small JPEG in the browser with a canvas
(`toDataURL("image/jpeg")`) and post it with `page.request.post("/api/photo-read", { multipart: { photo: { name, mimeType: "image/jpeg", buffer } } })`.

The tests:
- `signed out, the read answers 401 "session"`, using a fresh context.
- `a cross-site post is refused with 403 "origin"`, signed in as A with
  `headers: { origin: "https://evil.example" }`.
- `signed in, desk.jpg gives the five finds`, as A.
- `after 3 reads in test mode the next answers 429 "limit"`, as C. It reads `nothing.jpg` 3 times,
  then expects 429 with `{ ok: false, problem: "limit" }`.

- [ ] **Step 5: Run it to see it fail**

Run: `npx playwright test e2e/photo-read.spec.ts`
Expected: FAIL with 404s, because the route doesn't exist. If the build stops with
`SecurityFatalError`, rerun it. That's Next.js's own upgrade check.

- [ ] **Step 6: Implement the route handler**

Read the route handler guide first: `node_modules/next/dist/docs/01-app/01-getting-started/15-route-handlers.md`,
and the segment config for `maxDuration`.

`route.ts` exports `POST` and `maxDuration = 60`. In order:
1. `sameOrigin(origin, x-forwarded-host ?? host)`, else 403.
2. `auth()` from Clerk, else 401.
3. Parse the form. The `photo` must be a Blob with an `image/` type, of size 1 to
   `PHOTO_MAX_BYTES`, else 413.
4. **The count.**
   - In fake mode, an in-memory `Map<userId, number>` against `FAKE_DAILY_LIMIT`.
   - Otherwise, count own `photo_reads` rows from the last 24 hours with
     `select("id", { count: "exact", head: true }).gte("created_at", since)`. With
     `limitReached`, answer 429. If not reached, insert a row.
   - Any database error answers "unreadable".
5. **The read.**
   - In fake mode, `fakeFinds(file name)`.
   - Otherwise, `readPhoto(bytes)` from `reader.ts`, then `cleanFinds`.
6. Answer `{ ok: true, finds }`. A thrown error, a timeout, `stop_reason` `max_tokens` or
   `refusal`, or a missing key all answer 502 "unreadable", with `console.error` of the cause but
   never the key.

`reader.ts`, `readPhoto(jpeg: Uint8Array): Promise<unknown>`:
- a beta Messages call, model `claude-opus-5-5`, `max_tokens: 8000`,
  `output_config: { effort: "low", format: { type: "json_schema", schema: photoAnswerSchema() } }`,
  `betas: ["server-side-fallback-2026-07-01"]`, `fallbacks: "default"`
- the image as base64 `image/jpeg`, then `photoPrompt()` as text
- an SDK `timeout` of 45 s and `maxRetries: 1`
- returns the parsed JSON

In `playwright.config.ts`, add `env: { E2E_FAKE_PHOTO_READER: "1" }` to `webServer`.

- [ ] **Step 7: Implement `addItems`**

It goes in `app/inventory/actions.ts`, as `addItem` does:
- `signedIn()`, else `SESSION_ENDED`
- `checkFindDrafts(placeId, drafts)`
- one `.insert(rows.map(toRow)).select(ITEM_COLUMNS)`
- `ROW_SECURITY_REFUSED` maps to `changedElsewhere`, and the result to `{ ok: true, items }`

- [ ] **Step 8: Run the e2e test, then everything**

Run: `npx playwright test e2e/photo-read.spec.ts && npm test && npm run lint`
Expected: 4 passed, then all unit tests pass and lint is clean.

- [ ] **Step 9: Commit (only with Nikita's go-ahead)**

```bash
git add supabase/migrations/20261201100000_create_photo_reads.sql app/api/photo-read app/inventory/actions.ts playwright.config.ts package.json package-lock.json e2e/photo-read.spec.ts
git commit -m "Photo: read endpoint with limits, and saving several items"
```

---

### Task 3: The dialog

**Files:**
- Create: `app/inventory/PhotoDialog.tsx`
- Modify:
  - `app/inventory/ItemList.tsx` (a `photoButton?: ReactNode` prop, rendered next to Add item in
    both the empty and the filled list)
  - `app/inventory/InventoryScreen.tsx` (render `<PhotoButton>`, and merge the added items)
  - `app/inventory/QuantityStepper.tsx` (an optional `itemName` prop that puts the name in its
    three labels)
  - `app/globals.css` (`.photo-*` styles, reusing `.check-dialog`, `.check-row` and the chips)
- Test: `e2e/photo.spec.ts`

**Interfaces:**
- Consumes:
  - `POST /api/photo-read` and `addItems` from Task 2
  - `Find`, `likeOneHere`, `PHOTO_LONG_EDGE` and `PHOTO_MAX_BYTES` from Task 1
  - `ItemIcon`, `iconColour`, `detailSummary`, `KIND_LABELS`, `QuantityStepper` and `Problem`
- Produces:
  `PhotoButton({ places, items, placeId, onAdded }: { places: Place[]; items: Item[]; placeId: number; onAdded: (added: Item[], placeId: number) => void })`
  - It renders the "Add from photo" button, a hidden `<input type="file" accept="image/*">`, and
    the dialog.

- [ ] **Step 1: Write the failing e2e tests `e2e/photo.spec.ts`**

Skip the file when `E2E_BASE_URL` is set. Each test adds its own place with `addPlace`. Photos are
made in the browser with a canvas and set with
`setInputFiles({ name, mimeType: "image/jpeg", buffer })`.

Use users A and B only, at most 3 reads each per run, which is the fake limit. The tests:
- `finds five things, untick one, change How many, add them` (A):
  - expect "Found 5 things"
  - "Blue pen" has "Not sure which" and is unticked
  - untick "Blackwing 602", and set the "How many Pilot G2 0.7 Black" stepper to 3
  - the button reads "Add 3 to {place}"
  - after pressing it, the dialog is closed, the list shows the three with NEW badges, and
    "Pilot G2 0.7 Black" shows ×3
- `Like one here starts unticked` (A): add an item "Mnemosyne" first. The row
  "Mnemosyne A5 Spiral" shows "Like one here: Mnemosyne" and is unticked.
- `double-pressing Add saves once` (A): dblclick Add. The place's items count is right, with each
  name once.
- `nothing found` (B, `nothing.jpg`): shows "Couldn't find any stationery in that photo." and
  "Try another photo".
- `couldn't read it` (B, `unreadable.jpg`): shows "Couldn't read that photo. Try again."
- `a file the browser can't decode` (B, `broken.jpg` with the bytes `"not an image"`): shows
  "Couldn't read that photo. Try again.". It doesn't count as a read, because it never leaves the
  browser.
- `signed out mid-flow` (B): clear cookies, then pick `desk.jpg`. It shows "Sign in again".
- `on a phone the dialog fills the screen and the footer is visible` (A or B, whichever has a read
  left, at a 390×844 viewport): the "Add N to" button is within the viewport.
- `the limit says so` (C, `nothing.jpg`): pick it up to 4 times with Retake. By the 4th at the
  latest, the dialog shows "That's 50 photos today. You can add more tomorrow." This holds whether
  or not Task 2's test already used C's reads in this run. It adds nothing to C's stash.

- [ ] **Step 2: Run them to see them fail**

Run: `npx playwright test e2e/photo.spec.ts`
Expected: FAIL, because there's no "Add from photo" button.

- [ ] **Step 3: Implement `PhotoDialog.tsx` and wire it in**

- **Shrinking:** `createImageBitmap(file)` scaled to `PHOTO_LONG_EDGE`, canvas
  `toBlob("image/jpeg", 0.85)`. A failure goes to the "unreadable" state without a request.
- **The request:** posts with an `AbortController`. Cancel aborts it. A response for a photo
  that's no longer current is ignored.
- **States:** reading, found, nothing, unreadable, limit, session, and saving.
- **Rows:**
  - ticked by default, except `sure: false` and Like one here
  - each tick is a checkbox labelled "Add {name}"
- **The place picker** is a `<select>` labelled "Add to", starting on `placeId`. It reruns
  `likeOneHere`.
- **Retake** opens the file picker again, from the found, nothing and unreadable states. The
  limit message always shows "That's 50 photos today…", even though the fake limit is 3.
- **Add:**
  - disabled at 0 ticked, and while saving
  - calls `addItems`, then `onAdded(items, placeId)` and closes
  - an `addItems` failure shows its message with `Problem`, inside the dialog
- **In `InventoryScreen`,** `onAdded` merges the items into state. If the place differs, it
  switches tabs through `guard`.

- [ ] **Step 4: Run the tests to see them pass, then the whole e2e suite**

Run: `npx playwright test e2e/photo.spec.ts && npm run e2e`
Expected: the new ones pass. The full run passes as before, with the old 28 plus the new ones, and
the screenshot test skipped.

- [ ] **Step 5: Commit (only with Nikita's go-ahead)**

```bash
git add app/inventory/PhotoDialog.tsx app/inventory/ItemList.tsx app/inventory/InventoryScreen.tsx app/inventory/QuantityStepper.tsx app/globals.css e2e/photo.spec.ts
git commit -m "Photo: Add from photo dialog"
```

---

### Task 4: Live, documented and checked

**Files:**
- Modify:
  - `docs/security-pass.md`: section 4 becomes the model call, with the 50 a day limit, the
    8000-token cap, the 3 MB photo, the spending limit, the key, the origin check and the
    test-only switch. Add `photo_reads`' grants and policies, and the review of the new code.
  - `docs/what-changed.md`: a section on Add from photo, added on the day of the fair. Change
    "Not in v2" for photos.
  - `README.md` and `AGENTS.md`: what the app does, `lib/photo.ts`, the route, and the new table.
  - `e2e/screenshots.spec.ts`: shots of the dialog's found state, and a problem state, at 390 and
    1440.
- Create: `docs/screenshots/after/photo-*.png`

- [ ] **Step 1: Confirm Nikita has run the migration, set the key in Vercel and set the spending limit**

These are all Nikita's. Wait for their word on each, without checking any `.env` file.

- [ ] **Step 2: Push, and wait for the deploy**

Push only with Nikita's go-ahead. Poll the live site until `Add from photo` is in the HTML of
`/inventory` for a signed-in page, or until the new CSS class is served.

- [ ] **Step 3: The one live read**

Run Playwright against `E2E_BASE_URL` as user C, with a real photo Nikita provides at a path
outside the repo. Upload it, then expect "Found" or "Couldn't find any stationery" within 60 s, and
not "Couldn't read that photo". Press nothing else, so C's stash stays tidy. Record the time it took.

- [ ] **Step 4: Have Nikita rerun the grants and policies SQL for `photo_reads`, and record the result in the security pass**

- [ ] **Step 5: Run the fresh security review of the new code**

Use a subagent, as in v2's security pass, and record what it found.

- [ ] **Step 6: Take the screenshots, write the docs, and run everything**

Run: `npm test && npm run lint && npm run e2e`, then
`E2E_BASE_URL=https://final-project-51238-basunikita.vercel.app npm run e2e`
Expected: everything passes locally. The live run has the old 28 passing and the photo files
skipped.

- [ ] **Step 7: Commit and push (only with Nikita's go-ahead)**

```bash
git add docs README.md AGENTS.md e2e/screenshots.spec.ts
git commit -m "Photo: security pass, what changed and screenshots"
git push
```
