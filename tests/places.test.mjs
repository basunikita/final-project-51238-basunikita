import assert from "node:assert/strict";
import test from "node:test";
import { guessPlaceType, PLACE_COLOURS, PLACE_TYPES } from "../lib/places.ts";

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

test("every place type has a colour", () => {
  for (const type of PLACE_TYPES) assert.equal(typeof PLACE_COLOURS[type], "string");
});
