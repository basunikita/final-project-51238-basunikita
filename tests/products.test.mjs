import assert from "node:assert/strict";
import test from "node:test";
import { checkDetails, normaliseName } from "../lib/inventory.ts";
import { PRODUCTS } from "../lib/products.ts";

test("every starter product's details are valid for its type", () => {
  for (const product of PRODUCTS) {
    assert.equal(checkDetails(product.kind, product.details).ok, true, product.name);
  }
});

test("starter product names are unique, ignoring case and spaces", () => {
  assert.equal(new Set(PRODUCTS.map((p) => normaliseName(p.name))).size, PRODUCTS.length);
});

test("the origin story's notebook is on the list", () => {
  assert.deepEqual(
    PRODUCTS.find((p) => p.name === "Mnemosyne A5 Spiral"),
    {
      name: "Mnemosyne A5 Spiral",
      kind: "notebook",
      details: { size: "a5", ruling: "grid", binding: "spiral" },
    },
  );
});
