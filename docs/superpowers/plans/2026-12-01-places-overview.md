# Places overview Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The place tabs become colour quadrants on the main screen and a strip inside a
place. A place's type is guessed from its name, and the place screen drops its ink outlines.

**Architecture:**
- `lib/places.ts` guesses the type and maps it to a colour.
- `PlaceTabs` takes an `overview` flag and draws either the grid or the strip.
- `InventoryScreen` holds `overview` state, seeded by the page from whether the URL names a
  place.
- `PlaceHeader` becomes the colour band.

**Tech Stack:** Next.js 16.4.2, React 19.3, Tailwind 4, Playwright, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-01-places-overview-design.md`

## Global Constraints

- Live and passing by 5:00 PM on December 1, or reverted.
- Tabs keep `role="tab"`, names that start with the place's name, and `data-place-id`. The
  "Add a place", "Add place" and "Name the new place" controls keep their names, so the
  existing e2e tests stand.
- `lib/` uses erasable TypeScript only, with `.ts` imports.
- Execution: native, in this session (the deadline rules out a fresh agent per task). There's
  one fresh review at the end only if time allows before 5:00.

---

### Task 1: Place types

**Files:**
- Create: `lib/places.ts`
- Test: `tests/places.test.mjs`

**Produces:**
- `PLACE_TYPES = ["backpack", "desk", "shelf", "pouch", "box"] as const`
- `type PlaceType`
- `guessPlaceType(name: string): PlaceType`
- `PLACE_COLOURS: Record<PlaceType, string>`, holding CSS colour values

- [ ] Test: "Work backpack" → backpack, "Home desk" → desk, "Bookshelf" → shelf,
  "Pencil case" → pouch, "Small box" → box, "My room" → box, "Tote bag" → backpack and
  "Desk drawer" → box (the last type word wins). Every type has a colour.
- [ ] Watch it fail. Implement. Watch it pass with `npm test`. Commit.

### Task 2: The overview and the strip

**Files:**
- Create: `app/ui/PlaceArt.tsx`
- Modify:
  - `app/inventory/PlaceTabs.tsx`
  - `app/inventory/InventoryScreen.tsx`
  - `app/inventory/page.tsx`
  - `app/globals.css`
- Test: `e2e/overview.spec.ts`

**Interfaces:**
- `PlaceArt({ type, className })` draws the container, decoratively.
- `PlaceTabs` gains `overview: boolean` and `items: Item[]`.
- `PlaceHeader` gains `onAllPlaces: () => void`.
- `InventoryScreen` gains the `initialOverview: boolean` prop.

- [ ] Tests:
  - On a fresh `/inventory` the place's field shows its count, and no item list is shown.
  - Picking the field opens the place, with its items and "All places".
  - "All places" returns, and clears `place` from the URL.
  - A reload inside a place stays there.
  - "Add a place" from the overview opens the new place.
  - At 390 px, nothing on the overview scrolls sideways.
- [ ] Watch them fail. Implement. Watch them pass, then run `npm run e2e` (all of it).
  Commit and push.

### Task 3: Outline-free place screen, screenshots, docs

- [ ] CSS: `.list` and `.detail` lose their ink border for paper plus a soft shadow, and
  `.place-band` takes the place's colour.
- [ ] Retake the screenshots (`SCREENSHOTS=after`), adding `overview-390` and `overview-1440`.
- [ ] Add the overview to `docs/what-changed.md` and the README.
- [ ] Run everything, push, and check it live.
