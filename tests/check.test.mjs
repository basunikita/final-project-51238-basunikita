import assert from "node:assert/strict";
import test from "node:test";
import {
  addToTarget,
  checkStash,
  countLine,
  formLine,
  placesLine,
  usedUpLine,
} from "../lib/check.ts";

const places = [
  { id: 1, name: "Bookshelf", createdAt: "2026-11-17T10:00:00Z" },
  { id: 2, name: "Work backpack", createdAt: "2026-11-17T10:01:00Z" },
];

const item = (id, placeId, name, kind, details, extra = {}) => ({
  id,
  placeId,
  name,
  kind,
  state: "unused",
  details,
  quantity: 1,
  createdAt: "2026-11-17T10:02:00Z",
  ...extra,
});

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
  assert.deepEqual(
    q("notebook", " mnemosyne a5  SPIRAL", { size: "b5" }).matches.map((i) => i.id),
    [1],
  );
});

test("a name with no details matches only that name", () => {
  assert.deepEqual(q("notebook", "Maruman A5 grid", {}).matches.map((i) => i.id), [2]);
});

test("no name and no details matches every item of the type", () => {
  const r = q("notebook", "", {});
  assert.deepEqual(r.matches.map((i) => i.id), [1, 3, 2]);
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
  assert.deepEqual(
    checkStash(stash, places, { kind: "notebook", name: "Maruman A5 grid", details: {} }, 2).matches,
    [],
  );
});

test("adding to one you have needs the same type, name and state, and no clashing detail", () => {
  const draft = { kind: "pen", name: "pilot g2 0.7 black", state: "unused", details: { tip: "medium" } };
  assert.equal(addToTarget(stash, 2, draft, 1)?.id, 5);
  assert.equal(addToTarget(stash, 2, { ...draft, details: { ink: "blue" } }, 1), null);
  assert.equal(addToTarget(stash, 2, { ...draft, state: "in_use" }, 1), null);
  assert.equal(addToTarget(stash, 1, draft, 1), null);
  assert.equal(addToTarget(stash, 2, draft, 96)?.id, 5);
  assert.equal(addToTarget(stash, 2, draft, 97), null);
});
