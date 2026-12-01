import assert from "node:assert/strict";
import test from "node:test";
import {
  checkPlaceLook,
  guessPlaceType,
  PLACE_COLOUR_NAMES,
  PLACE_COLOURS,
  PLACE_TYPES,
  placeLook,
} from "../lib/places.ts";

const place = (over) => ({ id: 1, name: "Work backpack", createdAt: "", art: null, colour: null, ...over });

test("a place with no chosen look uses the guess from its name and that type's colour", () => {
  assert.deepEqual(placeLook(place()), { art: "backpack", colour: "blush" });
  assert.deepEqual(placeLook(place({ name: "Home desk" })), { art: "desk", colour: "butter" });
});

test("a chosen drawing or colour wins over the guess, each on its own", () => {
  assert.deepEqual(placeLook(place({ art: "shelf" })), { art: "shelf", colour: "mint" });
  assert.deepEqual(placeLook(place({ colour: "sky" })), { art: "backpack", colour: "sky" });
  assert.deepEqual(placeLook(place({ art: "box", colour: "lilac" })), { art: "box", colour: "lilac" });
});

test("only the five drawings and six colours are accepted", () => {
  assert.deepEqual(checkPlaceLook({ art: "desk", colour: "sky" }), { ok: true, value: { art: "desk", colour: "sky" } });
  assert.equal(PLACE_COLOUR_NAMES.length, 6);
  assert.equal(checkPlaceLook({ art: "castle", colour: "sky" }).ok, false);
  assert.equal(checkPlaceLook({ art: "desk", colour: "red" }).ok, false);
  assert.equal(checkPlaceLook({ art: "desk" }).ok, false);
  assert.equal(checkPlaceLook(null).ok, false);
});

test("a place's type is guessed from its name", () => {
  assert.equal(guessPlaceType("Work backpack"), "backpack");
  assert.equal(guessPlaceType("Home desk"), "desk");
  assert.equal(guessPlaceType("Bookshelf"), "shelf");
  assert.equal(guessPlaceType("Pencil case"), "pouch");
  assert.equal(guessPlaceType("Small box"), "box");
  assert.equal(guessPlaceType("Tote bag"), "backpack");
});

test("a name with no type word is a box, and the last type word wins", () => {
  assert.equal(guessPlaceType("My room"), "box");
  assert.equal(guessPlaceType(""), "box");
  assert.equal(guessPlaceType("Desk drawer"), "box");
  assert.equal(guessPlaceType("BACKPACK front pocket"), "pouch");
});

test("every colour has a CSS value, and every type a colour of its own by default", () => {
  for (const colour of PLACE_COLOUR_NAMES) assert.equal(typeof PLACE_COLOURS[colour], "string");
  for (const type of PLACE_TYPES) assert.ok(PLACE_COLOUR_NAMES.includes(placeLook(place({ art: type })).colour));
});
