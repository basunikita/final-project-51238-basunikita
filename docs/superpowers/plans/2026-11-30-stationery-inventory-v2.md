# Stationery Inventory v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add details per type, quantity, name autocomplete and "Do I already have this?" to the live v1 app, then do the design pass, the security pass and the write-ups for the fair on 2026-12-01.

**Architecture:** One migration adds `details jsonb` and `quantity int` to `items`. The detail lists, checks and matching rules live in `lib/` as plain TypeScript with `node --test` unit tests. The UI stays client components under `app/inventory/`, fed by the stash that `InventoryScreen` already holds, so the check and the suggestions run in the browser with no new queries. Each task ends deployable and is pushed (when Nikita says so) and checked live.

**Tech Stack:** Next.js 16.4.2 (App Router), React 19.3.0, Tailwind 4, Clerk 7.9.18, Supabase JS 2.118.0 with row-level security, Playwright 1.64.1 with `@clerk/testing`, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-30-stationery-inventory-v2-design.md` (approved by Nikita on 2026-11-30). The starter products are drafted in `docs/superpowers/specs/2026-11-30-starter-products.md`.

## Global Constraints

- No new dependencies. The combobox, chips, stepper and dialog are built in-house. If an install turns out to be needed, it goes through IMC's mirror with per-command settings (AGENTS.md), and the lockfile is pointed back at registry.npmjs.org.
- Keys live only in `.env.local`. Never read, print or search any `.env*` file by any means.
- No Supabase secret or service-role key anywhere. Queries on `places` and `items` never filter by `user_id` in code.
- `lib/` uses only erasable TypeScript (no `enum`, no parameter properties). One `lib/` file imports another with the `.ts` extension (`from "./inventory.ts"`), because `node --test` loads them directly.
- Test locally with `rm -rf .next && npm run build`, then `npx next start -p 3000 -H localhost`. Never use `-H 127.0.0.1`.
- Live tests: `E2E_BASE_URL=https://final-project-51238-basunikita.vercel.app npm run e2e`.
- v1's six e2e tests keep passing, locally and live. `/proposal` keeps working.
- Commit only when Nikita has said so (ask whether "commit as you go" holds for v2). Every push needs Nikita's go-ahead. Commit messages start `v2: ` and end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. The repo's local email is already `nbasu@uchicago.edu`.
- Copy that the spec fixes: the header button is "Do I have this?"; the dialog heading is "Do I already have this?"; places read "1 in Bookshelf, 1 in Work backpack"; nothing in the check is worded as a warning.
- Style: v1's tokens, borders and fonts in `app/globals.css`. Detail chips build on `.chip`, with butter for picked. The duplicate line is a mint panel with an ink border. The header button is a small blush button (`btn btn-small btn-primary`).
- Every new control works by keyboard. Each chip row is a labelled group. New messages are announced politely (a `role="status"` region that stays mounted, like `Problem`'s alert region).
- Docs refer to people as they/them unless their pronouns are stated.
- If time runs short, cut from the bottom (spec, "Order of work"): Task 10 first, then type guessing (`guessKind` and its tests in Task 4), then Task 7. Tasks 1, 3, 4, 5, 6, 8 and 9 are never cut.

## Review Focus

1. **Double-clicking "Add 1 to that one"** should add exactly one, as double-clicking Save saves one item in v1. Pinned by `double-clicking Add 1 to that one adds one` in Task 5.
2. **Escape in the check's Name field while suggestions are open** should close only the suggestions, not the whole dialog. Pinned by `Escape closes the suggestions first, then the dialog` in Task 6.
3. **Changing an existing item's type** should drop the old type's details and still save, because the server refuses details that don't belong. Pinned by `changing an item's type drops its old details and saves` in Task 3.
4. **Typing a How many outside 1 to 99, or not a whole number** ("0", "100", "2.5", blank) should show a message and save nothing. Pinned by `a How many outside 1 to 99 is refused in the form` in Task 3.
5. **A 390 px phone with the details open, or with the check dialog full of results and long names,** should not scroll sideways. Pinned by `nothing scrolls sideways on a phone` in Task 8.

---

### Task 1: Details and quantity in the data

**Files:**
- Create: `supabase/migrations/20261130120000_add_details_quantity.sql`
- Modify: `lib/inventory.ts`, `app/inventory/actions.ts`, `app/inventory/ItemForm.tsx`, `app/inventory/InventoryScreen.tsx`, `AGENTS.md` (the `items` table)
- Test: `tests/details.test.mjs`

**Interfaces:**
- Produces, in `lib/inventory.ts`:
  - `type DetailOption = { value: string; label: string; short: string }`
  - `type DetailSpec = { key: string; label: string; options: DetailOption[] }`
  - `type Details = Record<string, string>`
  - `const DETAILS: Record<Kind, DetailSpec[]>`
  - `const QUANTITY_MAX = 99`
  - `normaliseName(name: string): string`, which trims, collapses runs of whitespace to one space, and lowercases
  - `detailsForKind(kind: Kind, details: Record<string, unknown>): Details`, which keeps only the keys and values valid for `kind`
  - `checkDetails(kind: Kind, raw: unknown): { ok: true; value: Details } | Fail`
  - `checkQuantity(raw: unknown): { ok: true; value: number } | Fail`
  - `detailSummary(kind: Kind, details: Details): string`
  - `detailLabels(kind: Kind, details: Details): { key: string; label: string; value: string }[]`
  - `type ItemInput = { placeId: number; name: string; kind: Kind; state: ItemState; details: Details; quantity: number }`, which moves here from `actions.ts`
  - `checkItemInput(input: unknown): { ok: true; value: ItemInput } | Fail`
  - `Item` gains `details: Details; quantity: number`
- Produces, in `app/inventory/actions.ts`: `addItem` and `updateItem` save `details` and `quantity`.

**The detail lists** (the spec's table, with stored slugs). `label` is shown on chips and in the inspect panel. `short` is used in the one-line summary.

| Kind | key, label | options as `value` = `label` / `short` (short = label where not given) |
|---|---|---|
| notebook | `size`, Size | `pocket` Pocket, `a6` A6, `b6` B6, `a5` A5, `b5` B5, `a4` A4 |
| | `ruling`, Ruling | `lined` Lined, `grid` Grid, `dot` Dot, `blank` Blank |
| | `binding`, Binding | `spiral` Spiral, `sewn` Sewn, `stapled` Stapled, `glued` Glued, `ring` Ring |
| | `paper`, Paper | `thin` Thin (under 70 gsm) / Thin paper, `medium` Medium (70–100 gsm) / Medium paper, `thick` Thick (over 100 gsm) / Thick paper |
| | `fountainPen`, Fountain-pen friendly | `yes` Yes / Fountain-pen friendly, `no` No / Not for fountain pens |
| pen | `penType`, Pen type | `ballpoint` Ballpoint, `gel` Gel, `rollerball` Rollerball, `fountain` Fountain, `fineliner` Fineliner, `brush` Brush |
| | `tip`, Tip | `extra-fine` Extra fine (0.38 or less) / Extra fine tip, `fine` Fine (0.5) / Fine tip, `medium` Medium (0.7) / Medium tip, `broad` Broad (1.0 or more) / Broad tip |
| | `ink`, Ink colour | `black` Black / Black ink, `blue`, `red`, `green`, `purple`, `pink`, `orange`, `brown`, each the same way |
| | `refillable`, Refillable | `yes` Yes / Refillable, `no` No / Not refillable |
| pencil | `pencilType`, Pencil type | `wooden` Wooden, `mechanical` Mechanical, `coloured` Coloured |
| | `lead`, Lead size | `0.3` 0.3 mm, `0.5` 0.5 mm, `0.7` 0.7 mm, `0.9` 0.9 mm, `2.0` 2.0 mm |
| | `hardness`, Hardness | `4h` 4H, `2h` 2H, `h` H, `hb` HB, `b` B, `2b` 2B, `4b` 4B, `6b` 6B |
| highlighter | `colour`, Colour | `yellow` Yellow, `pink` Pink, `orange` Orange, `green` Green, `blue` Blue, `purple` Purple |
| | `hlTip`, Tip | `chisel` Chisel / Chisel tip, `bullet` Bullet / Bullet tip, `dual` Dual / Dual tip |
| | `hlType`, Highlighter type | `liquid` Liquid, `gel` Gel, `dry` Dry |
| | `smears`, Smears ink | `yes` Yes / Smears ink, `no` No / Doesn't smear |

The spec labels the three "Type" details plain "Type". This plan calls them "Pen type", "Pencil type" and "Highlighter type", because the form and the inspect panel already have a "Type" for the item's own type, and two groups both named "Type" would confuse a screen reader.

- [ ] **Step 1: Write the migration**

`supabase/migrations/20261130120000_add_details_quantity.sql` contains the spec's `alter table` exactly (Data model section), under a two-line comment saying that the details are one type's details as slugs, and that the app checks the keys and values.

- [ ] **Step 2: Stop. Ask Nikita to run the migration in the Supabase SQL editor**

The live v1 site keeps working after the migration, because both columns have defaults. Code that selects `details` breaks until the migration has run, so nothing from this task is pushed or e2e-tested before Nikita says it's done.

- [ ] **Step 3: Write the failing tests** in `tests/details.test.mjs`

```js
import assert from "node:assert/strict";
import test from "node:test";
import {
  checkDetails, checkItemInput, checkQuantity, DETAILS, detailLabels, detailSummary,
  detailsForKind, itemFromRow, normaliseName,
} from "../lib/inventory.ts";

const SAVE_FAILED = "Couldn't save. Try again.";

test("every type has the design's details, in order", () => {
  assert.deepEqual(DETAILS.notebook.map((d) => d.key), ["size", "ruling", "binding", "paper", "fountainPen"]);
  assert.deepEqual(DETAILS.pen.map((d) => d.key), ["penType", "tip", "ink", "refillable"]);
  assert.deepEqual(DETAILS.pencil.map((d) => d.key), ["pencilType", "lead", "hardness"]);
  assert.deepEqual(DETAILS.highlighter.map((d) => d.key), ["colour", "hlTip", "hlType", "smears"]);
  assert.deepEqual(DETAILS.notebook[0].options.map((o) => o.value), ["pocket", "a6", "b6", "a5", "b5", "a4"]);
});

test("details for the item's own type are accepted", () => {
  assert.deepEqual(checkDetails("notebook", { size: "a5", ruling: "grid" }), {
    ok: true, value: { size: "a5", ruling: "grid" },
  });
  assert.deepEqual(checkDetails("pen", {}), { ok: true, value: {} });
});

test("another type's detail, an unknown value or a non-object is refused", () => {
  for (const raw of [{ ink: "black" }, { size: "a3" }, { size: 5 }, { size: "a5", extra: "x" }, null, [], "a5", undefined]) {
    assert.deepEqual(checkDetails("notebook", raw), { ok: false, message: SAVE_FAILED });
  }
});

test("changing type keeps only the details that belong to the new type", () => {
  assert.deepEqual(detailsForKind("pencil", { size: "a5", pencilType: "wooden", hardness: "zz" }), {
    pencilType: "wooden",
  });
});

test("the summary lists what's set in the design's order, with short labels", () => {
  assert.equal(detailSummary("notebook", { binding: "spiral", size: "a5", ruling: "grid" }), "A5 · Grid · Spiral");
  assert.equal(detailSummary("pen", { refillable: "no", penType: "gel" }), "Gel · Not refillable");
  assert.equal(detailSummary("notebook", {}), "None yet");
});

test("the inspect rows use the full labels", () => {
  assert.deepEqual(detailLabels("notebook", { fountainPen: "yes", paper: "thin" }), [
    { key: "paper", label: "Paper", value: "Thin (under 70 gsm)" },
    { key: "fountainPen", label: "Fountain-pen friendly", value: "Yes" },
  ]);
});

test("How many is a whole number from 1 to 99", () => {
  assert.deepEqual(checkQuantity("3"), { ok: true, value: 3 });
  assert.deepEqual(checkQuantity(" 99 "), { ok: true, value: 99 });
  assert.deepEqual(checkQuantity(1), { ok: true, value: 1 });
  for (const raw of ["", "0", "100", "2.5", "-1", "two", 0, 100, 2.5, null]) {
    assert.deepEqual(checkQuantity(raw), { ok: false, message: "Pick how many, from 1 to 99." });
  }
});

test("names compare ignoring case and extra spaces", () => {
  assert.equal(normaliseName("  Mnemosyne   A5 spiral "), "mnemosyne a5 spiral");
});

test("an item's details and quantity are checked with it", () => {
  const input = { placeId: 1, name: " Pilot G2 ", kind: "pen", state: "unused", details: { ink: "black" }, quantity: 2 };
  assert.deepEqual(checkItemInput(input), { ok: true, value: { ...input, name: "Pilot G2" } });
  assert.equal(checkItemInput({ ...input, details: { size: "a5" } }).ok, false);
  assert.equal(checkItemInput({ ...input, details: undefined }).ok, false);
  assert.equal(checkItemInput({ ...input, quantity: 0 }).ok, false);
  assert.deepEqual(checkItemInput({ ...input, name: "" }), { ok: false, message: "Give the item a name." });
});

test("a v1 row reads as no details and one of it; stray stored details are ignored", () => {
  const row = { id: 1, place_id: 2, name: "Pen", kind: "pen", state: "unused", details: {}, quantity: 1, created_at: "2026-11-17T10:00:00Z" };
  assert.deepEqual(itemFromRow(row).details, {});
  assert.equal(itemFromRow(row).quantity, 1);
  assert.deepEqual(itemFromRow({ ...row, details: { size: "a5", ink: "blue" } }).details, { ink: "blue" });
});
```

- [ ] **Step 4: Run them to make sure they fail**

Run: `npm test`
Expected: FAIL, because `checkDetails` and the other new exports don't exist yet. v1's tests still pass.

- [ ] **Step 5: Implement the exports listed under Interfaces in `lib/inventory.ts`**

- `checkDetails` refuses any invalid input with `SAVE_FAILED`, because the UI can't produce one.
- `checkQuantity` accepts an integer number, or a string of digits after trimming.
- `checkItemInput` moves here from `actions.ts` and also checks `details` and `quantity`.
- `ITEM_COLUMNS` becomes `"id,place_id,name,kind,state,details,quantity,created_at"`.
- `itemFromRow` passes the stored details through `detailsForKind`. If they aren't a plain object, it uses `{}`.

- [ ] **Step 6: Wire the actions and the form**

- `actions.ts` imports `checkItemInput` and `ItemInput` from `@/lib/inventory`. It doesn't re-export the type, because a `"use server"` file should export only async functions. `toRow` adds `details` and `quantity`.
- `ItemForm` sends `details: item?.details ?? {}` and `quantity: item?.quantity ?? 1`, so editing in this state never wipes them.
- `ItemForm` and `InventoryScreen` import `ItemInput` from `@/lib/inventory`.
- In AGENTS.md, add the two columns to the `items` table, as `details jsonb not null default '{}'` and `quantity integer not null default 1` (1 to 99), with one line each on what they hold.

- [ ] **Step 7: Run all the checks**

Run: `npm test && npm run lint`
Expected: every test passes, and lint prints no errors.

Run: `npm run e2e`. This needs the migration from Step 2.
Expected: 6 passed.

- [ ] **Step 8: Commit**

```bash
git add supabase/migrations/20261130120000_add_details_quantity.sql lib/inventory.ts app/inventory/actions.ts app/inventory/ItemForm.tsx app/inventory/InventoryScreen.tsx AGENTS.md tests/details.test.mjs
git commit -m "v2: details and quantity on items, checked on the server"
```

- [ ] **Step 9: Push when Nikita says so, then run the live tests**

Wait until the new deploy is live (the home page's etag changes), then run the live e2e.
Expected: 6 passed.

---

### Task 2: "Before" screenshots of v1

The "What changed" write-up needs before-and-after pictures. The live site stays v1 until Task 3 is pushed, so this runs first.

**Files:**
- Create: `e2e/screenshots.spec.ts`, `docs/screenshots/before/*.png`
- Modify: `e2e/helpers.ts`, where `testUserEmail` and `signedInPage` accept `"A" | "B" | "C"`

**Interfaces:**
- Consumes: `signedInPage`, `addPlace` and `addItem` from `e2e/helpers.ts`.
- Produces: `e2e/screenshots.spec.ts`, run as `SCREENSHOTS=<before|after> E2E_BASE_URL=… npx playwright test e2e/screenshots.spec.ts`. Task 8 runs it again with `after`.

- [ ] **Step 1: Stop. Ask Nikita for a third Clerk test user**

Nikita creates a third test user (a `+clerk_test` email) in the Clerk dashboard and adds its email to `.env.local` as `E2E_USER_C_EMAIL`. Test users A and B have dozens of leftover test places, so they can't give tidy pictures.

- [ ] **Step 2: Write `e2e/screenshots.spec.ts`**

- Skip it with `test.skip(!process.env.SCREENSHOTS, "set SCREENSHOTS=before or after")`, so `npm run e2e` never runs it.
- For each viewport, 390×844 and then 1440×900, save full-page PNGs to `docs/screenshots/<SCREENSHOTS>/<name>-<width>.png`:
  - `home`: signed out, in a fresh context
  - `sign-in` and `sign-up`, both signed out
  - `welcome`: only if user C has no places yet
  - `list`: the Bookshelf tab with Mnemosyne A5 Spiral selected
  - `empty-place`: the Pencil case tab
  - `add-form`
  - `edit-form`: Mnemosyne A5 Spiral
- Seed user C's stash only if it's empty. Use the welcome chips Bookshelf, Work backpack and Home desk, plus your own "Pencil case", which stays empty. Then add these items:
  - **Bookshelf:** Mnemosyne A5 Spiral (Notebook), Leuchtturm1917 A5 Dotted (Notebook), Blackwing 602 (Pencil, In use)
  - **Work backpack:** Pilot G2 0.7 Black (Pen, In use), Zebra Mildliner (Highlighter)
  - **Home desk:** LAMY Safari (Pen)

- [ ] **Step 3: Run it against the live v1 site**

Run: `SCREENSHOTS=before E2E_BASE_URL=https://final-project-51238-basunikita.vercel.app npx playwright test e2e/screenshots.spec.ts`
Expected: 1 passed. `docs/screenshots/before/` holds 14 or 16 PNGs (16 if user C started empty). Look at two of them to confirm they show the seeded stash.

- [ ] **Step 4: Commit**

```bash
git add e2e/screenshots.spec.ts e2e/helpers.ts docs/screenshots/before
git commit -m "v2: before screenshots of v1 at 390 and 1440 px"
```

---

### Task 3: Details, How many and the display

**Files:**
- Create: `app/inventory/DetailsPicker.tsx`, `app/inventory/QuantityStepper.tsx`, `lib/icon-colours.ts`, `e2e/details.spec.ts`
- Modify: `app/inventory/ItemForm.tsx`, `app/inventory/InspectPanel.tsx`, `app/inventory/ItemList.tsx`, `app/ui/ItemIcon.tsx`, `app/globals.css`, `tests/details.test.mjs`

**Interfaces:**
- Consumes: `DETAILS`, `Details`, `detailsForKind`, `detailSummary`, `detailLabels`, `checkQuantity` and `QUANTITY_MAX` from Task 1.
- Produces:
  - `DetailChips({ kind, details, onChange }: { kind: Kind; details: Details; onChange: (next: Details) => void })`. It renders one `role="group"` per detail, labelled by the detail's label. Each option is a `<button type="button" className="chip" aria-pressed>`. Pressing the picked chip clears that detail. Task 6 reuses it in the dialog.
  - `DetailsDisclosure({ kind, details, onChange })`. It shows the label "Details", the `detailSummary` line, and a button whose visible text is "Edit", with an sr-only " details", so its accessible name is "Edit details". It has `aria-expanded` and `aria-controls`, and opens `DetailChips` below.
  - `QuantityStepper({ id, value, onChange, invalid, describedBy }: { …; value: string; onChange: (next: string) => void })`. It's a text input with `inputMode="numeric"`, labelled "How many", between a "−" button (aria-label "One fewer", disabled at 1) and a "+" button (aria-label "One more", disabled at 99).
  - `iconColour(kind: Kind, details: Details): string | null` in `lib/icon-colours.ts`.
  - `ItemIcon` gains an optional `colour?: string | null`. When it's set, it replaces the kind's colour.

The icon colours, *my call*: they're pastel, to sit with v1's palette, and each is readable against the ink outline.
- **Pen `ink`:** black `#4a4a55`, blue `#6c8fd6`, red `#e0645c`, green `#6fb38a`, purple `#9b7fd1`, pink `#f4a3bd`, orange `#f2a35e`, brown `#a5785a`.
- **Highlighter `colour`:** yellow `#ffe36e`, pink `#f9a8c9`, orange `#ffbf75`, green `#a8e6a1`, blue `#a8d5ee`, purple `#cdb4f0`.
- Anything else is `null`.

- [ ] **Step 1: Write the failing tests**

Add to `tests/details.test.mjs`:

```js
import { iconColour } from "../lib/icon-colours.ts";

test("pens take their ink colour and highlighters their colour", () => {
  assert.equal(iconColour("pen", { ink: "blue" }), "#6c8fd6");
  assert.equal(iconColour("highlighter", { colour: "yellow" }), "#ffe36e");
  assert.equal(iconColour("pen", {}), null);
  assert.equal(iconColour("notebook", { size: "a5" }), null);
});
```

Create `e2e/details.spec.ts`. It has four tests, each in a fresh place named with `Date.now()`:

```ts
test("an item saved with details and a count keeps them after a reload", async ({ browser }) => {
  // Add item → Name "Notebook D <stamp>" → "Edit details" → Size: A5, Ruling: Grid → "One more" twice → Save
  // expect the row to contain "×3"
  // expect the inspect panel rows: Size A5, Ruling Grid, How many 3
  // reload → the same row text and rows
});
test("pressing a picked detail again clears it", …);
  // Size A5 pressed → aria-pressed "true" → pressed again → "false", and the summary reads "None yet"
test("changing an item's type drops its old details and saves", …);
  // add a pen with Ink colour Black → Edit → Notebook → Save → no alert text,
  // and the inspect panel has no "Ink colour" row
test("a How many outside 1 to 99 is refused in the form", …);
  // for "0", "100", "2.5" and "": fill How many → Save
  // → "Pick how many, from 1 to 99." and the row count is unchanged
```

Locate chips with `page.getByRole("group", { name: "Size" }).getByRole("button", { name: "A5" })`, and the rows with `page.locator(".rows")`.

- [ ] **Step 2: Run them to make sure they fail**

Run: `npm test`
Expected: FAIL, because `lib/icon-colours.ts` doesn't exist.

Run: `npx playwright test e2e/details.spec.ts`
Expected: 4 failed, because there's no "Edit details" button and no "How many" field.

- [ ] **Step 3: Implement**

- **The form order** is Name, Type, Details (the `DetailsDisclosure`, closed by default), then State and How many on one row (`flex flex-wrap gap-3`), then Place when editing, then Save and Cancel.
- **The form state** holds `details` and `quantity` as a string. Setting the type also runs `setDetails((d) => detailsForKind(next, d))`.
- **On submit,** `checkQuantity` runs before the name check passes the input on. Its message shows under How many, through `Problem`, with `aria-invalid` set.
- **The list row** shows `×N` after the name when `quantity > 1`, as `<span aria-hidden="true">×3</span><span className="sr-only">, 3 of them</span>`.
- **The inspect panel** adds a "How many" row, then one row per `detailLabels` entry, after State.
- **Icons:** `ItemIcon` takes `colour={iconColour(item.kind, item.details)}` in the list and the inspect panel.
- **CSS:**
  - `.chip[aria-pressed="true"]` gets a butter background, a solid border and `box-shadow: 0 2px 0 var(--color-ink)`.
  - `.chip-row` is a flex-wrap group with a `gap` of 6px.
  - `.summary-line` is the dashed disclosure box from the 1B mockup.

- [ ] **Step 4: Run them to make sure they pass**

Run: `npm test && npm run lint && npm run e2e`
Expected: every unit test passes, and the e2e run says 10 passed (v1's 6 plus these 4), 1 skipped (the screenshots).

- [ ] **Step 5: Commit, then push when Nikita says so and run the live e2e**

```bash
git add app/inventory/DetailsPicker.tsx app/inventory/QuantityStepper.tsx lib/icon-colours.ts app/inventory/ItemForm.tsx app/inventory/InspectPanel.tsx app/inventory/ItemList.tsx app/ui/ItemIcon.tsx app/globals.css tests/details.test.mjs e2e/details.spec.ts
git commit -m "v2: details behind Edit, How many, and details in the inspect panel"
```

---

### Task 4: Autocomplete

**Files:**
- Create: `lib/products.ts`, `lib/suggest.ts`, `app/inventory/NameCombobox.tsx`, `app/inventory/KindPicker.tsx`, `tests/products.test.mjs`, `tests/suggest.test.mjs`, `e2e/autocomplete.spec.ts`
- Modify: `app/inventory/ItemForm.tsx` (it gains an `items: Item[]` prop), `app/inventory/InventoryScreen.tsx` (it passes `items`), `app/globals.css`

**Interfaces:**
- Consumes: `normaliseName`, `detailsForKind`, `detailSummary` and `checkDetails` from Task 1.
- Produces:
  - `type Product = { name: string; kind: Kind; details: Details }` and `const PRODUCTS: Product[]` in `lib/products.ts`
  - In `lib/suggest.ts`:
    - `type Suggestion = { name: string; kind: Kind; details: Details; own: boolean }`
    - `const SUGGESTION_LIMIT = 6`
    - `suggestionPool(items: Item[], products: Product[]): Suggestion[]`
    - `matchSuggestions(text: string, pool: Suggestion[]): Suggestion[]`
    - `guessKind(name: string): Kind | null`
  - `NameCombobox({ id, value, onChange, onPick, pool, invalid, describedBy, autoFocus })`. It renders the labelled input and the listbox. Task 6 reuses it in the dialog.
  - `KindPicker({ name, value, onChange }: { name: string; value: Kind | null; onChange: (kind: Kind) => void })`. These are v1's four type tiles, moved out of `ItemForm` unchanged. `null` means no tile is picked, which only the dialog uses (Task 6).

**The rules** (from the spec's Autocomplete section):
- **The pool** is the person's own items, one suggestion per normalised name, taken from the newest item with that name. They come newest first, with `own: true`, followed by the products in list order.
- **When an own name equals a product's name** (normalised), there's one suggestion with the own name and kind. Its details are `detailsForKind(own.kind, { ...product.details, ...own.details })`, and the product isn't listed again.
- **Matching:**
  - Split the normalised text on spaces. Every typed word must be the start of some word in the normalised suggestion name.
  - Blank text matches nothing.
  - Show at most 6, in pool order.
- **Type guessing:** the last word in the name that's a type word wins. The words are:
  - **pen:** pen, pens, gel, ballpoint, rollerball, fountain, fineliner, brush
  - **notebook:** notebook, notebooks, journal, spiral, notepad, sketchbook, planner
  - **pencil:** pencil, pencils, mechanical
  - **highlighter:** highlighter, highlighters, mildliner, textliner
- **In the add form,** the guess sets the type only until the person picks a type themselves, or picks a suggestion. There's no guessing in Edit.
- **Picking a suggestion** sets the name, type and details. It doesn't change state, place or How many.

- [ ] **Step 1: Copy the starter list into `lib/products.ts`**

First apply any changes Nikita has sent for `docs/superpowers/specs/2026-11-30-starter-products.md`. If none have come, use the draft as it is and say so in the commit message. Write each product's details as slugs from Task 1's table, and leave blanks out.

- [ ] **Step 2: Write the failing tests**

`tests/products.test.mjs`:

```js
test("every starter product's details are valid for its type", () => {
  for (const product of PRODUCTS) assert.equal(checkDetails(product.kind, product.details).ok, true, product.name);
});
test("starter product names are unique, ignoring case and spaces", () => {
  assert.equal(new Set(PRODUCTS.map((p) => normaliseName(p.name))).size, PRODUCTS.length);
});
test("the origin story's notebook is on the list", () => {
  assert.deepEqual(PRODUCTS.find((p) => p.name === "Mnemosyne A5 Spiral"), {
    name: "Mnemosyne A5 Spiral", kind: "notebook", details: { size: "a5", ruling: "grid", binding: "spiral" },
  });
});
```

`tests/suggest.test.mjs`, with these fixtures:
- **Products:** Mnemosyne A5 Spiral (`{ size: "a5", ruling: "grid", binding: "spiral" }`), Mnemosyne A4 Spiral (`{ size: "a4" }`), and Pilot G2 0.7 Black (pen, `{ penType: "gel", tip: "medium", ink: "black", refillable: "yes" }`).
- **`own(id, name, kind, details, createdAt = "2026-11-17T10:00:00Z")`** builds an `Item` in place 1 that's unused, with a quantity of 1.

```js
test("every typed word must start a word in the name, ignoring case", () => {
  const pool = suggestionPool([], products);
  assert.deepEqual(matchSuggestions("mnemo", pool).map((s) => s.name), ["Mnemosyne A5 Spiral", "Mnemosyne A4 Spiral"]);
  assert.deepEqual(matchSuggestions("A5 SPI", pool).map((s) => s.name), ["Mnemosyne A5 Spiral"]);
  assert.deepEqual(matchSuggestions("nemo", pool), []);
  assert.deepEqual(matchSuggestions("   ", pool), []);
});
test("the person's own items come first, newest first, and there are at most six", …);
  // 7 own pens named "Pen 1".."Pen 7", created in that order, matched with "pen"
  // → 6 results, starting "Pen 7", "Pen 6"
test("an own item with a starter's name is one suggestion: own details win, the starter fills the rest", () => {
  const pool = suggestionPool([own(1, "mnemosyne a5 spiral", "notebook", { ruling: "dot" })], products);
  assert.deepEqual(matchSuggestions("mnemosyne a5", pool), [
    { name: "mnemosyne a5 spiral", kind: "notebook", details: { size: "a5", ruling: "dot", binding: "spiral" }, own: true },
  ]);
});
test("a v1 item with no details doesn't hide the starter's details", …);
  // own "Mnemosyne A5 Spiral" with {} → details { size: "a5", ruling: "grid", binding: "spiral" }
test("several own items with one name make one suggestion, from the newest", …);
test("a type word in the name guesses the type, and the last one wins", () => {
  assert.equal(guessKind("blue gel pen"), "pen");
  assert.equal(guessKind("A5 notebook"), "notebook");
  assert.equal(guessKind("Mechanical pencil"), "pencil");
  assert.equal(guessKind("Zebra Mildliner"), "highlighter");
  assert.equal(guessKind("fountain pen friendly notebook"), "notebook");
  assert.equal(guessKind("Mnemosyne"), null);
  assert.equal(guessKind("Pentel"), null);
});
```

`e2e/autocomplete.spec.ts`, each test in a fresh place:

```ts
test("picking a suggestion fills in the type and details", …);
  // Add item → type "mnemo" into Name → click option /^Mnemosyne A5 Spiral/
  // → Name has value "Mnemosyne A5 Spiral", the Notebook radio is checked,
  //   and the details summary reads "A5 · Grid · Spiral" → Save
  // → the inspect panel has a Size A5 row
test("Down and Enter pick a suggestion without saving, and Escape closes the list", …);
  // type "pilot g2 0.7" → ArrowDown → Enter → Name "Pilot G2 0.7 Black", the heading still starts "New item in"
  // → type " x" → the listbox is visible → Escape → the listbox is hidden and the form is still open
test("a type word sets the type until a type is picked", …);
  // type "blue gel pen" → the Pen radio is checked → click Pencil → type " refill" → Pencil is still checked
```

- [ ] **Step 3: Run them to make sure they fail**

Run: `npm test`, then `npx playwright test e2e/autocomplete.spec.ts`
Expected: the unit tests fail on the missing modules, and the e2e tests fail on the missing options.

- [ ] **Step 4: Implement**

**The combobox** follows the WAI-ARIA combobox pattern with a listbox popup:
- The input has `role="combobox"`, `aria-expanded`, `aria-controls`, `aria-autocomplete="list"` and `aria-activedescendant`.
- Each option has `role="option"`, with `aria-selected` on the highlighted one. It shows an `ItemIcon` (with `iconColour`), the name, and a meta line: the kind label, plus ` · <detailSummary>` when details are set.
- **When it opens:** when the typed text changes and has matches.
- **When it closes:** on a pick, on Escape, and on blur. An option's `onMouseDown` calls `preventDefault`, so a click still picks.
- **The keys:**
  - ArrowDown opens the list or moves down, and ArrowUp moves up.
  - Enter picks the highlighted option and calls `preventDefault`, so the form isn't submitted. With the list closed, Enter submits as before.
  - Escape, while the list is open, calls `preventDefault` and `stopPropagation`, so a surrounding `<dialog>` stays open (Task 6).
- **Layout:** the list is absolutely positioned under the input, inside a `relative` wrapper, above the fields below it. It uses paper rows with a butter highlight.
- **The pool:** `ItemForm` builds it with `useMemo(() => suggestionPool(items, PRODUCTS), [items])`.

- [ ] **Step 5: Run them to make sure they pass**

Run: `npm test && npm run lint && npm run e2e`
Expected: every test passes, and the e2e run says 13 passed, 1 skipped (the screenshots).

- [ ] **Step 6: Commit, then push when Nikita says so and run the live e2e**

```bash
git add lib/products.ts lib/suggest.ts app/inventory/NameCombobox.tsx app/inventory/KindPicker.tsx app/inventory/ItemForm.tsx app/inventory/InventoryScreen.tsx app/globals.css tests/products.test.mjs tests/suggest.test.mjs e2e/autocomplete.spec.ts
git commit -m "v2: name autocomplete from known products and your own items"
```

---

### Task 5: The duplicate line in the form, and "Add 1 to that one"

**Files:**
- Create: `lib/check.ts`, `app/inventory/LikeThisLine.tsx`, `tests/check.test.mjs`, `e2e/check.spec.ts`
- Modify: `lib/inventory.ts`, `app/inventory/actions.ts`, `app/inventory/ItemForm.tsx`, `app/inventory/InventoryScreen.tsx`, `app/globals.css`, `tests/inventory.test.mjs`

**Interfaces:**
- Consumes: `normaliseName` and `Details` (Task 1), and the form state from Tasks 3 and 4.
- Produces, in `lib/check.ts`:
  - `type CheckQuery = { kind: Kind; name: string; details: Details }`
  - `type PlaceCount = { placeId: number; name: string; count: number }`
  - `type CheckResult = { matches: Item[]; usedUp: Item[]; count: number; places: PlaceCount[]; usedUpPlaces: PlaceCount[]; broad: boolean }`
  - `checkStash(items: Item[], places: Place[], query: CheckQuery, exceptId?: number): CheckResult`
  - `placesLine(places: PlaceCount[]): string`, `formLine(result: CheckResult): string`, `countLine(kind: Kind, count: number, broad: boolean): string`, `usedUpLine(places: PlaceCount[]): string`
  - `type AddToDraft = { kind: Kind; name: string; state: ItemState; details: Details }`
  - `addToTarget(items: Item[], placeId: number, draft: AddToDraft, by: number): Item | null`
- Produces, in `lib/inventory.ts`: `CHANGED_ELSEWHERE = "This changed somewhere else. Reload to see the latest."`. `failureMessage("PGRST116")` returns it (PostgREST's code when `.single()` finds no row).
- Produces, in `actions.ts`: `addToItem(id: number, expected: number, by: number): Promise<{ ok: true; item: Item } | Fail>`

**The matching rule** (spec, "The matching rule"), as code, because the plain reading of "or every detail matches" would let a bare name match every item:

```ts
function isLike(item: Item, query: CheckQuery): boolean {
  if (item.kind !== query.kind) return false;
  const name = normaliseName(query.name);
  const wanted = Object.entries(query.details);
  if (name === "" && wanted.length === 0) return true; // "You have 5 notebooks"
  if (name !== "" && normaliseName(item.name) === name) return true;
  return wanted.length > 0 && wanted.every(([key, value]) => item.details[key] === value);
}
```

- **`checkStash`:**
  - It skips `exceptId`, and puts used-up likes in `usedUp`, not in `matches`.
  - Rows come in tab order (the `places` order), then list order.
  - `count` and the per-place counts add up quantities.
  - `broad` means no name and no details.
- **`addToTarget`:**
  - The target is the first item in that place with the same kind, normalised name and state, and with no key set on both with different values.
  - If no item qualifies, or `target.quantity + by > 99`, it returns `null`.
- **`addToItem`:**
  - It checks the session, then that `id` is an id, that `expected` and `by` are whole numbers of at least 1, and that `expected + by <= 99`.
  - It runs `update({ quantity: expected + by }).eq("id", id).eq("quantity", expected).select(ITEM_COLUMNS).single()`. When the row changed or is gone, that's PGRST116, which is `CHANGED_ELSEWHERE`.

- [ ] **Step 1: Write the failing tests**

`tests/check.test.mjs` uses two places, Bookshelf (1) and Work backpack (2), and this stash. `item(id, placeId, name, kind, details, extra = {})` builds an unused `Item` with a quantity of 1, and `extra` overrides those fields.

```js
const stash = [
  item(1, 1, "Mnemosyne A5 Spiral", "notebook", { size: "a5", ruling: "grid", binding: "spiral" }),
  item(2, 2, "Maruman A5 grid", "notebook", { size: "a5", ruling: "grid" }),
  item(3, 1, "Leuchtturm1917 A5 Dotted", "notebook", { size: "a5", ruling: "dot" }),
  item(4, 1, "Mnemosyne A5 Spiral", "notebook", {}, { state: "used_up" }),
  item(5, 2, "Pilot G2 0.7 Black", "pen", { penType: "gel", ink: "black" }, { quantity: 3 }),
];
const q = (kind, name, details) => checkStash(stash, places, { kind, name, details });

test("same type and every detail asked for matches", () => {
  const r = q("notebook", "", { size: "a5", ruling: "grid" });
  assert.deepEqual(r.matches.map((i) => i.id), [1, 2]);
  assert.equal(r.count, 2);
  assert.equal(placesLine(r.places), "1 in Bookshelf, 1 in Work backpack");
  assert.equal(formLine(r), "You have 2 like this: 1 in Bookshelf, 1 in Work backpack.");
  assert.equal(countLine("notebook", r.count, r.broad), "2 like this");
});
test("the same name matches, ignoring case and spaces, even when details differ", () => {
  assert.deepEqual(q("notebook", " mnemosyne a5  SPIRAL", { size: "b5" }).matches.map((i) => i.id), [1]);
});
test("a name with no details matches only that name", () => {
  assert.deepEqual(q("notebook", "Maruman A5 grid", {}).matches.map((i) => i.id), [2]);
});
test("no name and no details matches every item of the type", () => {
  const r = q("notebook", "", {});
  assert.deepEqual(r.matches.map((i) => i.id), [1, 3, 2]); // tab order: Bookshelf, then Work backpack
  assert.equal(countLine("notebook", r.count, r.broad), "You have 3 notebooks");
  assert.equal(countLine("notebook", 1, true), "You have 1 notebook");
});
test("an item with the detail left blank doesn't match a query that sets it", () => {
  assert.deepEqual(q("notebook", "", { binding: "spiral" }).matches.map((i) => i.id), [1]);
});
test("counts add up quantities, not rows", () => {
  const r = q("pen", "pilot g2 0.7 black", {});
  assert.equal(r.count, 3);
  assert.equal(placesLine(r.places), "3 in Work backpack");
});
test("used-up items don't count, but are listed apart", () => {
  const r = q("notebook", "Mnemosyne A5 Spiral", {});
  assert.equal(r.count, 1);
  assert.deepEqual(r.usedUp.map((i) => i.id), [4]);
  assert.equal(usedUpLine(r.usedUpPlaces), "Used up: 1 in Bookshelf");
});
test("another type never matches", () => {
  assert.deepEqual(q("pen", "Mnemosyne A5 Spiral", {}).matches, []);
});
test("the item being edited doesn't count", () => {
  assert.deepEqual(checkStash(stash, places, { kind: "notebook", name: "Maruman A5 grid", details: {} }, 2).matches, []);
});
test("adding to one you have needs the same type, name and state, and no clashing detail", () => {
  const draft = { kind: "pen", name: "pilot g2 0.7 black", state: "unused", details: { tip: "medium" } };
  assert.equal(addToTarget(stash, 2, draft, 1)?.id, 5);
  assert.equal(addToTarget(stash, 2, { ...draft, details: { ink: "blue" } }, 1), null);
  assert.equal(addToTarget(stash, 2, { ...draft, state: "in_use" }, 1), null);
  assert.equal(addToTarget(stash, 1, draft, 1), null);
  assert.equal(addToTarget(stash, 2, draft, 96)?.id, 5);
  assert.equal(addToTarget(stash, 2, draft, 97), null); // 3 + 97 is past 99
});
```

Add to `tests/inventory.test.mjs`: `assert.equal(failureMessage("PGRST116"), "This changed somewhere else. Reload to see the latest.")`.

`e2e/check.spec.ts`, each test in a fresh place `Check <stamp>`. Earlier runs leave Pilot G2s in user A's other places, so assert on this place's part of the line, not on the total:

```ts
test("adding one you already have offers to add to it", …);
  // add "Pilot G2 0.7 Black" by picking its suggestion → Add item → pick it again
  // → status contains `1 in Check <stamp>` → "One more" → the button reads "Add 2 to that one" → click it
  // → this place has 1 row, containing "×3" → reload → still "×3"
test("Save still makes a separate row", …);
  // the same setup → Save → this place has 2 rows
test("double-clicking Add 1 to that one adds one", …);
  // the same setup → dblclick "Add 1 to that one" → reload → 1 row, containing "×2"
```

- [ ] **Step 2: Run them to make sure they fail**

Run: `npm test`, then `npx playwright test e2e/check.spec.ts`
Expected: FAIL, because `lib/check.ts` doesn't exist and there's no status line.

- [ ] **Step 3: Implement**

**`LikeThisLine({ result, target, by, onAddTo })`:**
- A `role="status"` wrapper is always mounted.
- Inside it, a mint `.like-this` panel shows only when the query has a name or a detail and `result.count >= 1`. It reads `formLine(result)`.
- When `target` isn't null, it adds a `btn btn-small` button reading `Add ${by} to that one`, guarded by a `busy` ref like Save.

**In `ItemForm`:**
- Compute `checkStash(items, places, { kind, name, details }, item?.id)`.
- In the add form only, also compute `addToTarget(items, placeId, { kind, name, state, details }, quantity)`, where `quantity` is How many after `checkQuantity`. Use 1 when How many isn't valid.
- Render the line above Save.

**`InventoryScreen.onAddTo(target, by)`:**
- It calls `addToItem(target.id, target.quantity, by)`.
- On success, it replaces the item in `items`, selects it, closes the editor, announces `Added ${by} to ${name}. You have ${quantity} now.`, and focuses the detail heading.
- On failure, the message shows in the form's `Problem`.

- [ ] **Step 4: Run them to make sure they pass**

Run: `npm test && npm run lint && npm run e2e`
Expected: every test passes, and the e2e run says 16 passed, 1 skipped (the screenshots).

- [ ] **Step 5: Commit, then push when Nikita says so and run the live e2e**

```bash
git add lib/check.ts lib/inventory.ts app/inventory/LikeThisLine.tsx app/inventory/actions.ts app/inventory/ItemForm.tsx app/inventory/InventoryScreen.tsx app/globals.css tests/check.test.mjs tests/inventory.test.mjs e2e/check.spec.ts
git commit -m "v2: show what you already have while adding, and add to it"
```

---

### Task 6: The "Do I have this?" dialog

**Files:**
- Create: `app/inventory/CheckDialog.tsx`
- Modify: `app/inventory/layout.tsx`, `app/inventory/InventoryScreen.tsx`, `app/globals.css`, `e2e/check.spec.ts`

**Interfaces:**
- Consumes:
  - `checkStash`, `countLine`, `placesLine` and `usedUpLine` (Task 5)
  - `NameCombobox`, `KindPicker`, `suggestionPool`, `guessKind` and `PRODUCTS` (Task 4)
  - `DetailChips` and `iconColour` (Task 3)
- Produces:
  - `CHECK_SLOT_ID = "check-slot"`, exported from `CheckDialog.tsx`. `layout.tsx` renders `<div id={CHECK_SLOT_ID} />` just before `<UserButton />`, inside one `flex items-center gap-2` wrapper.
  - `CheckButton({ places, items, onJump }: { places: Place[]; items: Item[]; onJump: (placeId: number, itemId: number) => void })`. `InventoryScreen` renders it in both the welcome view and the stash view.

**How it works:**
- **Placement:**
  - `CheckButton` renders through `createPortal` into the slot.
  - It finds the slot with `useSyncExternalStore(() => () => {}, () => document.getElementById(CHECK_SLOT_ID), () => null)`. That gives null on the server and during hydration, so the server and client render the same, and there's no `setState` in an effect.
- **Opening and closing:**
  - The button "Do I have this?" calls `showModal()` on a native `<dialog aria-labelledby>`.
  - The dialog's contents mount only while it's open. The `close` event unmounts them. That keeps a second "Name" field out of the page for `getByLabel` in the e2e helpers.
  - On a phone (`max-width: 639px`), the dialog fills the screen.
  - The Close button and Escape return focus to "Do I have this?", which is the native behaviour.
- **What's in it:**
  - The heading "Do I already have this?"
  - `NameCombobox`, labelled "Name"
  - `KindPicker`, with no type picked at first. Until a tile is picked, `guessKind` of the name sets the type.
  - `DetailChips` for the picked type
  - The result
- **The result:**
  - **With no type yet:** "Pick what you're about to buy."
  - **With no places:** "Your stash is empty. Add a place first." and a button "Add a place" that closes the dialog.
  - **With a count of 0:** "Nothing like this yet."
  - **Otherwise:**
    - `countLine` in large Fredoka, then `placesLine`.
    - Then one `<button>` row per match, showing the icon, the name, `<Place> · <State>`, and `×N` when N is more than 1.
    - Then `usedUpLine` when anything is used up.
    - Clicking a row closes the dialog and calls `onJump`.
- **`InventoryScreen.jumpTo(placeId, itemId)`:**
  - It sets the place and item, closes the editor, and moves focus to the detail heading.
  - In welcome mode, it also leaves welcome.

- [ ] **Step 1: Write the failing tests** in `e2e/check.spec.ts`

```ts
test("the check finds an item by its details and opens it", …);
  // fresh place P → add "Mnemosyne A5 Spiral" by picking its suggestion → "Do I have this?"
  // → dialog "Do I already have this?" → type "mnemo" in the dialog's Name → pick the suggestion
  // → a result row containing P → click it → the dialog is hidden, the P tab has aria-selected "true",
  //   and #detail-heading reads "Mnemosyne A5 Spiral"
test("before a type is picked, the check asks for one", …);
  // open → "Pick what you're about to buy."
test("nothing like this yet", …);
  // Highlighter → Colour Purple, Tip Bullet, Highlighter type Dry → "Nothing like this yet."
test("Escape closes the suggestions first, then the dialog", …);
  // open → type "mnemo" → listbox visible → Escape → listbox hidden, dialog visible
  // → Escape → dialog hidden, and "Do I have this?" is focused
```

- [ ] **Step 2: Run them to make sure they fail**

Run: `npx playwright test e2e/check.spec.ts`
Expected: the 4 new tests fail, because there's no "Do I have this?" button.

- [ ] **Step 3: Implement** as described above.

- [ ] **Step 4: Run them to make sure they pass**

Run: `npm test && npm run lint && npm run e2e`
Expected: every test passes, and the e2e run says 20 passed, 1 skipped (the screenshots).

- [ ] **Step 5: Commit, then push when Nikita says so and run the live e2e**

```bash
git add app/inventory/CheckDialog.tsx app/inventory/layout.tsx app/inventory/InventoryScreen.tsx app/globals.css e2e/check.spec.ts
git commit -m "v2: Do I already have this? in the header"
```

---

### Task 7: The three small fixes

**Files:**
- Create: `e2e/small-fixes.spec.ts`
- Modify: `app/inventory/InventoryScreen.tsx`, `app/inventory/ItemForm.tsx`, `app/inventory/Problem.tsx`, `app/inventory/actions.ts`

**Interfaces:**
- Consumes: `CHANGED_ELSEWHERE` (Task 5), and `jumpTo` and `selectPlace` (Task 6 and v1).
- Produces:
  - `ItemForm` gains `onDirtyChange: (dirty: boolean) => void`, `confirmDiscard: boolean`, `onDiscard: () => void` and `onKeepEditing: () => void`.
  - `InventoryScreen` gains `guard(leave: () => void): void`.

**The rules:**
- **Unsaved changes:**
  - **When a form counts as changed:** "dirty" means any field differs from what the form opened with. `ItemForm` reports it in a `useEffect`, and `InventoryScreen` keeps it in a ref.
  - **What's guarded:** `guard` wraps a row click or key pick, `selectPlace` (tab clicks and arrow keys), "Add item" and `jumpTo`.
  - **The prompt:** with a dirty form open, the action waits in state, and the form shows an inline panel above Save. It reads "Discard your changes?" with Discard and "Keep editing", and focus moves to "Keep editing".
  - **The answers:** Discard runs the waiting action. "Keep editing" drops it and focuses the Name field.
  - An untouched form closes as in v1.
- **"Sign in again"** opens in a new tab: `target="_blank" rel="noopener noreferrer"`, plus an sr-only " (opens in a new tab)".
- **Changed elsewhere:**
  - `Problem` renders `CHANGED_ELSEWHERE` with a `btn btn-small` "Reload" button that calls `window.location.reload()`.
  - `deleteItem` and `deletePlace` add `.select("id")`. Zero rows returned means `CHANGED_ELSEWHERE`.
  - `addItem` and `updateItem` map error `42501`, which row-level security raises when the place is gone, to `CHANGED_ELSEWHERE`.
  - Rename and update of a missing row are already PGRST116 (Task 5).

- [ ] **Step 1: Write the failing tests** in `e2e/small-fixes.spec.ts`

```ts
test("clicking another item with unsaved changes asks first", …);
  // place with items First and Second → select First → Edit → change Name to "First changed"
  // → click Second → "Discard your changes?" → "Keep editing" → Name still "First changed"
  // → click Second → Discard → #detail-heading reads Second
test("saving an item deleted in another tab says it changed somewhere else", …);
  // user A, two pages in one context → page 1 adds place and item → page 2 opens ?place=&item=
  // → page 1 deletes the item → page 2 clicks Edit, changes the name, saves
  // → "This changed somewhere else. Reload to see the latest." and a "Reload" button
test("after the session ends, Sign in again opens in a new tab", …);
  // two pages in one context → clerk.signOut({ page: page2 }) → page 1 saves a new item
  // → the link "Sign in again" has target "_blank"
```

- [ ] **Step 2: Run them to make sure they fail**

Run: `npx playwright test e2e/small-fixes.spec.ts`
Expected: 3 failed. There's no prompt yet, the message reads "Couldn't save. Try again.", and the link has no target.

If the third test fails for another reason, such as Clerk redirecting page 1 on sign-out before Save, rule on it. Replace it with a check of the `Problem` markup through `page.evaluate` on a forced `SESSION_ENDED`, and record the ruling.

- [ ] **Step 3: Implement** as described above.

- [ ] **Step 4: Run them to make sure they pass**

Run: `npm test && npm run lint && npm run e2e`
Expected: every test passes, and the e2e run says 23 passed, 1 skipped (the screenshots).

- [ ] **Step 5: Commit, then push when Nikita says so and run the live e2e**

```bash
git add e2e/small-fixes.spec.ts app/inventory/InventoryScreen.tsx app/inventory/ItemForm.tsx app/inventory/Problem.tsx app/inventory/actions.ts
git commit -m "v2: ask before discarding edits; sign in in a new tab; say when something changed elsewhere"
```

---

### Task 8: The design pass at 390 and 1440 px, and a new person's walkthrough

**Files:**
- Create: `e2e/phone.spec.ts`, `docs/screenshots/after/*.png`, `docs/design-pass.md` (notes for "What changed")
- Modify: `e2e/screenshots.spec.ts`, plus whatever the pass finds, most likely `app/globals.css`, `app/inventory/layout.tsx`, `app/inventory/loading.tsx` and `app/inventory/page.tsx`

**Interfaces:**
- Consumes: everything above.
- Produces: `docs/screenshots/after/` and `docs/design-pass.md`, which Task 9 cites.

- [ ] **Step 1: Write the failing phone test** `e2e/phone.spec.ts`

```ts
test("nothing scrolls sideways on a phone", async ({ browser }) => {
  // 390×844 → a place named "W".repeat(27) + Date.now() → Add item with an 80-character name
  // → Edit details, with a chip picked in every row → assert no sideways scroll
  // → Save → "Do I have this?" → Notebook → assert no sideways scroll
  // no sideways scroll: documentElement.scrollWidth - clientWidth === 0
  // (for the dialog, also its scrollWidth - clientWidth === 0)
});
```

- [ ] **Step 2: Run it**

Run: `npx playwright test e2e/phone.spec.ts`
Expected: it fails if anything overflows. If it passes first time, keep it as a guard, and say so in `docs/design-pass.md`.

- [ ] **Step 3: Extend `e2e/screenshots.spec.ts` for v2 and capture "after"**

- **Adds when `SCREENSHOTS=after`:**
  - `add-form-details` (Details open), `check-empty-type`, `check-result` (Notebook, A5) and `check-nothing`, each at both widths
  - `check-empty-stash`, if user C started empty
  - `loading` (the route's `loading.tsx`, reached through a slowed network with `page.route`)
  - `error` (the "Your stash didn't open" page, with `page.route` failing the request)
- **Sets details:** if user C's demo items have none, the script gives each one the details from its starter product, by editing it and picking its own suggestion. It sets Pilot G2 0.7 Black's How many to 3.

Run: `SCREENSHOTS=after E2E_BASE_URL=https://final-project-51238-basunikita.vercel.app npx playwright test e2e/screenshots.spec.ts`. This runs after Task 7 is live.
Expected: 1 passed, and the PNGs are in `docs/screenshots/after/`.

- [ ] **Step 4: Review every screenshot at both widths**

Check visual hierarchy, spacing, type size, alignment, touch targets of at least 24 px, colour contrast, and that loading, empty and error look designed.

Fix what's off, one commit per fix. Note each in `docs/design-pass.md` as what was wrong, what changed, and before/after file names. The header at 390 px (logo, "Do I have this?" and the account button on one row) is the likeliest problem. If it wraps, show only the notebook icon of the logo below 640 px, keeping "Stationery Inventory" as sr-only text.

- [ ] **Step 5: A new person's walkthrough**

Dispatch a fresh subagent that hasn't seen this conversation. Give it:
- the live URL
- `e2e/helpers.ts` (to sign in as user C)
- one sentence: "You own a Mnemosyne A5 spiral notebook. Log it in your Bookshelf, then pretend you're in a shop about to buy another and find out whether you have one."

It writes a throwaway Playwright script in the scratchpad (not in `e2e/`) that does this one step at a time, with a screenshot per step. It reads the screenshots and reports where a newcomer would hesitate. Add its findings to `docs/design-pass.md` under "Walkthrough", and fix any that would stop someone finishing the core task.

- [ ] **Step 6: Run the checks**

Run: `npm test && npm run lint && npm run e2e`
Expected: every test passes, and the e2e run says 24 passed, 1 skipped (the screenshots).

- [ ] **Step 7: Commit, then push when Nikita says so and run the live e2e**

```bash
git add e2e/phone.spec.ts e2e/screenshots.spec.ts docs/screenshots/after docs/design-pass.md
git commit -m "v2: design pass at 390 and 1440 px"
```

The fixes from Step 4 are committed as they're made.

---

### Task 9: The security pass and the write-ups

**Files:**
- Create: `docs/security-pass.md`, `docs/what-changed.md`
- Modify: `README.md`, `AGENTS.md`

- [ ] **Step 1: Go through the handout's checklist, and record evidence for each item**

- **Signed-in checks:**
  - Every exported server action begins with `signedIn()`, including `addToItem`.
  - `loadInventory` checks `auth()`.
  - `proxy.ts` protects `/inventory`.
  - Cite file and line for each.
- **Grants and row-level security:**
  - Nikita runs, in the SQL editor:
    - `select grantee, table_name, privilege_type from information_schema.role_table_grants where table_schema = 'public' and table_name in ('places','items') order by 1,2,3;`
    - `select tablename, policyname, roles, cmd from pg_policies where schemaname = 'public';`
  - Paste the results into the doc.
  - Confirm `anon` has nothing, and that the new columns are covered by the existing update policy.
- **The data checks:** `checkDetails` and `checkQuantity` on the server, and the `jsonb` size and type check and the `quantity` range in the database.
- **Keys and the deny rule:**
  - `.claude/settings.json` denies reading `.env*`.
  - `git ls-files | grep -i env` lists nothing secret.
  - `git grep -nE 'sk_(live|test)_|service_role|SUPABASE_SECRET'` finds nothing.
- **Rate limit:** there are no model calls, so no rate limit or token cap is needed. Say why.
- **The privacy test** passes live.

- [ ] **Step 2: Run `/security-review`, then a fresh-session review**

Run the `security-review` skill on the v2 commits (`git diff 11b0683..HEAD`).

Then dispatch a fresh subagent that hasn't seen this conversation. Give it the repo path and AGENTS.md, and ask it to try to read or change another person's data, or to store something the app shouldn't accept, by reading the code. It must not use the live site.

For each finding, record it as confirmed or not. Fix the confirmed ones with a failing test first, and note each fix in the doc.

- [ ] **Step 3: Write `docs/what-changed.md`**

What changed since v1, and why, in this order:
- Isha's notes, quoted exactly from `docs/v2-plan.md`, each followed by what v2 did about it
- the review fixes
- the design pass, with before-and-after images from `docs/screenshots/`
- what was left out, and why: photo recognition, ratings and animations, and "Move to…" unless Task 10 ships

Leave a heading "Second round of testing", which Nikita fills in after showing v2 to people.

- [ ] **Step 4: Update the README and AGENTS.md**

- **README:**
  - "What v1 does" becomes "What it does", covering v2's features.
  - Link the security pass and "What changed" next to the v2 plan.
  - Checks lists the new e2e files.
- **AGENTS.md:** add the new `lib/` files (`products.ts`, `suggest.ts`, `check.ts`, `icon-colours.ts`), each with one line on what it holds.

- [ ] **Step 5: Commit, then push when Nikita says so**

```bash
git add docs/security-pass.md docs/what-changed.md README.md AGENTS.md
git commit -m "v2: security pass and what changed since v1"
```

---

### Task 10 (only if Tasks 1 to 9 are live with time to spare): "Move to…"

**Files:**
- Create: `e2e/move.spec.ts`
- Modify: `app/inventory/InspectPanel.tsx`, `app/inventory/InventoryScreen.tsx`, `app/globals.css`

**What it does:**
- A "Move to…" button next to Edit opens a small menu (a disclosure of buttons) of the other places.
- Picking one calls `updateItem` with the new `placeId` and the item's other fields unchanged.
- The row slides out (`@keyframes` under `prefers-reduced-motion: no-preference` only), and the neighbour is selected.
- The announcement is "Moved X to Y."

- [ ] **Step 1: Write the failing test** `e2e/move.spec.ts`: "moving an item with Move to… files it in the other place". It uses two fresh places, moves one item, then checks that the second tab lists it and the first doesn't, before and after a reload.
- [ ] **Step 2: Run it to make sure it fails.** Expected: there's no "Move to…" button.
- [ ] **Step 3: Implement the button, the menu and the move.**
- [ ] **Step 4: Run all the checks.** Run: `npm test && npm run lint && npm run e2e`. Expected: every test passes.
- [ ] **Step 5: Commit, then push when Nikita says so.** Add a line about "Move to…" to `docs/what-changed.md`.
