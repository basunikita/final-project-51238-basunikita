import assert from "node:assert/strict";
import test from "node:test";
import { DETAILS, KINDS } from "../lib/inventory.ts";
import {
  checkFindDrafts,
  cleanFinds,
  fakeFinds,
  likeOneHere,
  PHOTO_DAILY_LIMIT,
  PHOTO_MAX_FINDS,
  photoAnswerSchema,
  readAllowed,
  sameOrigin,
} from "../lib/photo.ts";

const item = (over) => ({
  id: 1,
  placeId: 7,
  name: "Pilot G2",
  kind: "pen",
  state: "unused",
  details: {},
  quantity: 1,
  createdAt: "2026-12-01T00:00:00Z",
  ...over,
});
const find = (over) => ({ kind: "pen", name: "Pilot G2 0.7 Black", details: {}, quantity: 1, sure: true, ...over });

test("the schema allows only the four types and every detail key with its values", () => {
  const s = photoAnswerSchema();
  const f = s.properties.items.items;
  assert.deepEqual(f.properties.kind.enum, [...KINDS]);
  // Structured output rejects array-size limits; cleanFinds keeps at most PHOTO_MAX_FINDS.
  assert.equal(JSON.stringify(s).includes("maxItems"), false);
  assert.equal(PHOTO_MAX_FINDS, 30);
  for (const kind of KINDS) {
    for (const spec of DETAILS[kind]) {
      assert.deepEqual(
        f.properties.details.properties[spec.key].enum,
        spec.options.map((o) => o.value),
      );
    }
  }
  assert.equal(f.properties.details.additionalProperties, false);
  assert.equal(f.additionalProperties, false);
});

test("cleanFinds drops unknown types and bad names, and keeps only details for the type", () => {
  const out = cleanFinds({
    items: [
      find({ kind: "spaceship" }),
      find({ name: "   " }),
      find({ name: "x".repeat(81) }),
      find({ kind: "pen", details: { size: "a5", penType: "gel" } }),
    ],
  });
  assert.equal(out.length, 1);
  assert.deepEqual(out[0].details, { penType: "gel" });
});

test("cleanFinds sets a How many outside 1 to 99 to 1, and a missing sure to false", () => {
  const out = cleanFinds({
    items: [find({ quantity: 0 }), find({ quantity: 100 }), find({ quantity: 1.5 }), find({ sure: "yes" })],
  });
  assert.deepEqual(
    out.map((f) => f.quantity),
    [1, 1, 1, 1],
  );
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
  assert.equal(
    sameOrigin("https://final-project-51238-basunikita.vercel.app", "final-project-51238-basunikita.vercel.app"),
    true,
  );
  assert.equal(sameOrigin("http://localhost:3100", "localhost:3100"), true);
  assert.equal(sameOrigin("https://evil.example", "final-project-51238-basunikita.vercel.app"), false);
  assert.equal(sameOrigin(null, "localhost:3100"), false);
  assert.equal(sameOrigin("not a url", "localhost:3100"), false);
});

// The read is recorded before counting, so reads sent at the same moment each
// see the others: the count always includes this read.
test("a read is allowed while the count, including itself, is at most 50", () => {
  assert.equal(PHOTO_DAILY_LIMIT, 50);
  assert.equal(readAllowed(1, PHOTO_DAILY_LIMIT), true);
  assert.equal(readAllowed(50, PHOTO_DAILY_LIMIT), true);
  assert.equal(readAllowed(51, PHOTO_DAILY_LIMIT), false);
});

test("checkFindDrafts refuses a tampered save and passes a good one through as unused items", () => {
  const good = { kind: "pen", name: "Pilot G2", details: { penType: "gel" }, quantity: 2 };
  const ok = checkFindDrafts(7, [good]);
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.value, [
    { placeId: 7, name: "Pilot G2", kind: "pen", state: "unused", details: { penType: "gel" }, quantity: 2 },
  ]);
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
