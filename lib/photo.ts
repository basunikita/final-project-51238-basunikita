import {
  checkItemInput,
  checkItemName,
  DETAILS,
  type Details,
  detailsForKind,
  type Fail,
  type Item,
  type ItemInput,
  isKind,
  KIND_LABELS,
  KINDS,
  type Kind,
  nameWords,
  QUANTITY_MAX,
  SAVE_FAILED,
  startsWords,
} from "./inventory.ts";
import { PRODUCTS } from "./products.ts";

// "Add from photo": what the model may answer, how its answer is checked,
// and which finds look like something already in the place. The model's
// answer is treated like input from an attacker.

export const PHOTO_DAILY_LIMIT = 50;
export const PHOTO_MAX_FINDS = 30;
export const PHOTO_MAX_BYTES = 3 * 1024 * 1024;
export const PHOTO_LONG_EDGE = 2000;
// In Playwright runs the model is replaced by fakeFinds, and reads are
// counted in the server's memory against this lower limit.
export const FAKE_DAILY_LIMIT = 5;

export type Find = { kind: Kind; name: string; details: Details; quantity: number; sure: boolean };
export type FindDraft = { kind: Kind; name: string; details: Details; quantity: number };
export type ReadProblem = "session" | "origin" | "limit" | "unreadable" | "too_big";
export type ReadAnswer = { ok: true; finds: Find[] } | { ok: false; problem: ReadProblem };

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function photoAnswerSchema(): object {
  const detailProperties: Record<string, object> = {};
  for (const kind of KINDS) {
    for (const spec of DETAILS[kind]) {
      detailProperties[spec.key] = { type: "string", enum: spec.options.map((option) => option.value) };
    }
  }
  return {
    type: "object",
    properties: {
      // Structured output doesn't accept array-size limits, so cleanFinds keeps at most
      // PHOTO_MAX_FINDS.
      items: {
        type: "array",
        items: {
          type: "object",
          properties: {
            kind: { type: "string", enum: [...KINDS] },
            name: { type: "string" },
            details: { type: "object", properties: detailProperties, additionalProperties: false },
            quantity: { type: "integer" },
            sure: { type: "boolean" },
          },
          required: ["kind", "name", "details", "quantity", "sure"],
          additionalProperties: false,
        },
      },
    },
    required: ["items"],
    additionalProperties: false,
  };
}

export function photoPrompt(): string {
  const details = KINDS.map((kind) => {
    const lines = DETAILS[kind].map(
      (spec) => `  - ${spec.key} (${spec.label}): ${spec.options.map((o) => `${o.value} = ${o.label}`).join(", ")}`,
    );
    return `${KIND_LABELS[kind]} (kind "${kind}"):\n${lines.join("\n")}`;
  }).join("\n");
  const products = PRODUCTS.map((product) => `- ${product.name} (${product.kind})`).join("\n");
  return `This photo is of someone's stationery, for an inventory app. List each piece of stationery you can see.

The app has four types: notebook, pen, pencil and highlighter. Leave out everything else, such as rulers, erasers, tape, phones and mugs. If there is no stationery, answer with an empty list.

For each find:
- kind: one of the four types.
- name: if it is clearly one of the known products below, use that exact name. Otherwise use a short plain name a person would write, with the brand if you can read it, such as "Blue pen", "Black spiral notebook" or "Muji gel pen". At most 80 characters.
- details: only what the photo shows, such as a printed size, a label, or an ink-coloured cap or barrel. Leave out anything you can't see rather than guessing. Use only these keys and values, and only the ones for the find's type:
${details}
- quantity: identical items (same product, same details) are one find, with how many of them you can see.
- sure: true when you can tell which product or kind of item it is. false when you can only tell its type.

Known products:
${products}`;
}

function cleanQuantity(raw: unknown): number {
  return Number.isInteger(raw) && (raw as number) >= 1 && (raw as number) <= QUANTITY_MAX ? (raw as number) : 1;
}

export function cleanFinds(raw: unknown): Find[] {
  if (!isPlainObject(raw) || !Array.isArray(raw.items)) return [];
  const finds: Find[] = [];
  for (const entry of raw.items) {
    if (finds.length === PHOTO_MAX_FINDS) break;
    if (!isPlainObject(entry) || !isKind(entry.kind) || typeof entry.name !== "string") continue;
    const name = checkItemName(entry.name);
    if (!name.ok) continue;
    finds.push({
      kind: entry.kind,
      name: name.value,
      details: isPlainObject(entry.details) ? detailsForKind(entry.kind, entry.details) : {},
      quantity: cleanQuantity(entry.quantity),
      sure: entry.sure === true,
    });
  }
  return finds;
}

// Loose on purpose: the model's name rarely matches what someone typed, and
// the pen on the desk may be in use. Used-up items aren't "here" any more.
export function likeOneHere(find: { kind: Kind; name: string }, items: Item[], placeId: number): Item | null {
  return (
    items.find(
      (item) =>
        item.placeId === placeId &&
        item.kind === find.kind &&
        item.state !== "used_up" &&
        (startsWords(nameWords(find.name), item.name) || startsWords(nameWords(item.name), find.name)),
    ) ?? null
  );
}

export function sameOrigin(origin: string | null, host: string | null): boolean {
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

// The read is recorded before it's counted, so reads sent at the same moment
// each see the others, and countWithThisRead always includes this one.
export function readAllowed(countWithThisRead: number, limit: number): boolean {
  return countWithThisRead <= limit;
}

// The server's check of the finds the browser sends back to save.
export function checkFindDrafts(placeId: number, raw: unknown): { ok: true; value: ItemInput[] } | Fail {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > PHOTO_MAX_FINDS) {
    return { ok: false, message: SAVE_FAILED };
  }
  const value: ItemInput[] = [];
  for (const row of raw) {
    if (!isPlainObject(row)) return { ok: false, message: SAVE_FAILED };
    const checked = checkItemInput({
      placeId,
      name: row.name,
      kind: row.kind,
      state: "unused",
      details: row.details,
      quantity: row.quantity,
    });
    if (!checked.ok) return checked;
    value.push(checked.value);
  }
  return { ok: true, value };
}

const DESK_FINDS: Find[] = [
  {
    kind: "notebook",
    name: "Mnemosyne A5 Spiral",
    details: { size: "a5", ruling: "grid", binding: "spiral" },
    quantity: 1,
    sure: true,
  },
  {
    kind: "pen",
    name: "Pilot G2 0.7 Black",
    details: { penType: "gel", tip: "medium", ink: "black" },
    quantity: 2,
    sure: true,
  },
  { kind: "highlighter", name: "Stabilo Boss Original Yellow", details: { colour: "yellow" }, quantity: 1, sure: true },
  { kind: "pencil", name: "Blackwing 602", details: { pencilType: "wooden" }, quantity: 1, sure: true },
  { kind: "pen", name: "Blue pen", details: {}, quantity: 1, sure: false },
];

// The answer the fake reader gives in Playwright runs, by the photo's file name.
export function fakeFinds(fileName: string): Find[] | "unreadable" {
  if (fileName === "nothing.jpg") return [];
  if (fileName === "unreadable.jpg") return "unreadable";
  return DESK_FINDS.map((find) => ({ ...find, details: { ...find.details } }));
}
