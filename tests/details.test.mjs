import assert from "node:assert/strict";
import test from "node:test";
import { iconColour } from "../lib/icon-colours.ts";
import {
  checkDetails,
  checkItemInput,
  checkQuantity,
  DETAILS,
  detailLabels,
  detailSummary,
  detailsForKind,
  itemFromRow,
  normaliseName,
} from "../lib/inventory.ts";

const SAVE_FAILED = "Couldn't save. Try again.";

test("every type has the design's details, in order", () => {
  assert.deepEqual(
    DETAILS.notebook.map((d) => d.key),
    ["size", "ruling", "binding", "paper", "fountainPen"],
  );
  assert.deepEqual(DETAILS.pen.map((d) => d.key), ["penType", "tip", "ink", "refillable"]);
  assert.deepEqual(DETAILS.pencil.map((d) => d.key), ["pencilType", "lead", "hardness"]);
  assert.deepEqual(DETAILS.highlighter.map((d) => d.key), ["colour", "hlTip", "hlType", "smears"]);
  assert.deepEqual(
    DETAILS.notebook[0].options.map((o) => o.value),
    ["pocket", "a6", "b6", "a5", "b5", "a4"],
  );
});

test("details for the item's own type are accepted", () => {
  assert.deepEqual(checkDetails("notebook", { size: "a5", ruling: "grid" }), {
    ok: true,
    value: { size: "a5", ruling: "grid" },
  });
  assert.deepEqual(checkDetails("pen", {}), { ok: true, value: {} });
});

test("another type's detail, an unknown value or a non-object is refused", () => {
  for (const raw of [
    { ink: "black" },
    { size: "a3" },
    { size: 5 },
    { size: "a5", extra: "x" },
    null,
    [],
    "a5",
    undefined,
  ]) {
    assert.deepEqual(checkDetails("notebook", raw), { ok: false, message: SAVE_FAILED });
  }
});

test("changing type keeps only the details that belong to the new type", () => {
  assert.deepEqual(detailsForKind("pencil", { size: "a5", pencilType: "wooden", hardness: "zz" }), {
    pencilType: "wooden",
  });
});

test("the summary lists what's set in the design's order, with short labels", () => {
  assert.equal(
    detailSummary("notebook", { binding: "spiral", size: "a5", ruling: "grid" }),
    "A5 · Grid · Spiral",
  );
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
  const input = {
    placeId: 1,
    name: " Pilot G2 ",
    kind: "pen",
    state: "unused",
    details: { ink: "black" },
    quantity: 2,
  };
  assert.deepEqual(checkItemInput(input), { ok: true, value: { ...input, name: "Pilot G2" } });
  assert.equal(checkItemInput({ ...input, details: { size: "a5" } }).ok, false);
  assert.equal(checkItemInput({ ...input, details: undefined }).ok, false);
  assert.equal(checkItemInput({ ...input, quantity: 0 }).ok, false);
  assert.deepEqual(checkItemInput({ ...input, name: "" }), {
    ok: false,
    message: "Give the item a name.",
  });
});

test("a v1 row reads as no details and one of it; stray stored details are ignored", () => {
  const row = {
    id: 1,
    place_id: 2,
    name: "Pen",
    kind: "pen",
    state: "unused",
    details: {},
    quantity: 1,
    created_at: "2026-11-17T10:00:00Z",
  };
  assert.deepEqual(itemFromRow(row).details, {});
  assert.equal(itemFromRow(row).quantity, 1);
  assert.deepEqual(itemFromRow({ ...row, details: { size: "a5", ink: "blue" } }).details, {
    ink: "blue",
  });
});

test("pens take their ink colour and highlighters their colour", () => {
  assert.equal(iconColour("pen", { ink: "blue" }), "#6c8fd6");
  assert.equal(iconColour("highlighter", { colour: "yellow" }), "#ffe36e");
  assert.equal(iconColour("pen", {}), null);
  assert.equal(iconColour("notebook", { size: "a5" }), null);
});
