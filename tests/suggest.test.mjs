import assert from "node:assert/strict";
import test from "node:test";
import { guessKind, matchSuggestions, suggestionPool } from "../lib/suggest.ts";

const products = [
  {
    name: "Mnemosyne A5 Spiral",
    kind: "notebook",
    details: { size: "a5", ruling: "grid", binding: "spiral" },
  },
  { name: "Mnemosyne A4 Spiral", kind: "notebook", details: { size: "a4" } },
  {
    name: "Pilot G2 0.7 Black",
    kind: "pen",
    details: { penType: "gel", tip: "medium", ink: "black", refillable: "yes" },
  },
];

const own = (id, name, kind, details, createdAt = "2026-11-17T10:00:00Z") => ({
  id,
  placeId: 1,
  name,
  kind,
  state: "unused",
  details,
  quantity: 1,
  createdAt,
});

test("every typed word must start a word in the name, ignoring case", () => {
  const pool = suggestionPool([], products);
  assert.deepEqual(
    matchSuggestions("mnemo", pool).map((s) => s.name),
    ["Mnemosyne A5 Spiral", "Mnemosyne A4 Spiral"],
  );
  assert.deepEqual(matchSuggestions("A5 SPI", pool).map((s) => s.name), ["Mnemosyne A5 Spiral"]);
  assert.deepEqual(matchSuggestions("nemo", pool), []);
  assert.deepEqual(matchSuggestions("   ", pool), []);
});

test("the person's own items come first, newest first, and there are at most six", () => {
  const items = [1, 2, 3, 4, 5, 6, 7].map((n) =>
    own(n, `Pen ${n}`, "pen", {}, `2026-11-${10 + n}T10:00:00Z`),
  );
  const found = matchSuggestions("pen", suggestionPool(items, products));
  assert.equal(found.length, 6);
  assert.deepEqual(
    found.slice(0, 2).map((s) => s.name),
    ["Pen 7", "Pen 6"],
  );
  assert.equal(found.every((s) => s.own), true);
});

test("an own item with a starter's name is one suggestion: own details win, the starter fills the rest", () => {
  const pool = suggestionPool([own(1, "mnemosyne a5 spiral", "notebook", { ruling: "dot" })], products);
  assert.deepEqual(matchSuggestions("mnemosyne a5", pool), [
    {
      name: "mnemosyne a5 spiral",
      kind: "notebook",
      details: { size: "a5", ruling: "dot", binding: "spiral" },
      own: true,
    },
  ]);
});

test("a v1 item with no details doesn't hide the starter's details", () => {
  const pool = suggestionPool([own(1, "Mnemosyne A5 Spiral", "notebook", {})], products);
  assert.deepEqual(matchSuggestions("mnemosyne a5", pool)[0].details, {
    size: "a5",
    ruling: "grid",
    binding: "spiral",
  });
});

test("several own items with one name make one suggestion, from the newest", () => {
  const pool = suggestionPool(
    [
      own(1, "Maruman A5 grid", "notebook", { size: "a5" }, "2026-11-10T10:00:00Z"),
      own(2, "maruman  a5 GRID", "notebook", { size: "a5", ruling: "grid" }, "2026-11-20T10:00:00Z"),
    ],
    products,
  );
  assert.deepEqual(matchSuggestions("maruman", pool), [
    { name: "maruman  a5 GRID", kind: "notebook", details: { size: "a5", ruling: "grid" }, own: true },
  ]);
});

test("a type word in the name guesses the type, and the last one wins", () => {
  assert.equal(guessKind("blue gel pen"), "pen");
  assert.equal(guessKind("A5 notebook"), "notebook");
  assert.equal(guessKind("Mechanical pencil"), "pencil");
  assert.equal(guessKind("Zebra Mildliner"), "highlighter");
  assert.equal(guessKind("fountain pen friendly notebook"), "notebook");
  assert.equal(guessKind("Mnemosyne"), null);
  assert.equal(guessKind("Pentel"), null);
  assert.equal(guessKind("constructor"), null);
});
