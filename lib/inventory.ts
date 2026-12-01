export const KINDS = ["notebook", "pen", "pencil", "highlighter"] as const;
export type Kind = (typeof KINDS)[number];

export const STATES = ["unused", "in_use", "used_up"] as const;
export type ItemState = (typeof STATES)[number];

export const KIND_LABELS: Record<Kind, string> = {
  notebook: "Notebook",
  pen: "Pen",
  pencil: "Pencil",
  highlighter: "Highlighter",
};

export const STATE_LABELS: Record<ItemState, string> = {
  unused: "Unused",
  in_use: "In use",
  used_up: "Used up",
};

export const SUGGESTED_PLACES = ["Work backpack", "Home desk", "Bookshelf"];

export const PLACE_NAME_MAX = 40;
export const ITEM_NAME_MAX = 80;
export const QUANTITY_MAX = 99;

// Each type's details. Values are stored as the short slugs; `label` is shown
// on chips and in the inspect panel, `short` in the one-line summary.
export type DetailOption = { value: string; label: string; short: string };
export type DetailSpec = { key: string; label: string; options: DetailOption[] };
export type Details = Record<string, string>;

function options(...pairs: [value: string, label: string, short?: string][]): DetailOption[] {
  return pairs.map(([value, label, short]) => ({ value, label, short: short ?? label }));
}

function yesNo(yes: string, no: string): DetailOption[] {
  return options(["yes", "Yes", yes], ["no", "No", no]);
}

function colours(names: string[], suffix = ""): DetailOption[] {
  return names.map((name) => {
    const label = name[0].toUpperCase() + name.slice(1);
    return { value: name, label, short: `${label}${suffix}` };
  });
}

export const DETAILS: Record<Kind, DetailSpec[]> = {
  notebook: [
    {
      key: "size",
      label: "Size",
      options: options(["pocket", "Pocket"], ["a6", "A6"], ["b6", "B6"], ["a5", "A5"], ["b5", "B5"], ["a4", "A4"]),
    },
    {
      key: "ruling",
      label: "Ruling",
      options: options(["lined", "Lined"], ["grid", "Grid"], ["dot", "Dot"], ["blank", "Blank"]),
    },
    {
      key: "binding",
      label: "Binding",
      options: options(
        ["spiral", "Spiral"],
        ["sewn", "Sewn"],
        ["stapled", "Stapled"],
        ["glued", "Glued"],
        ["ring", "Ring"],
      ),
    },
    {
      key: "paper",
      label: "Paper",
      options: options(
        ["thin", "Thin (under 70 gsm)", "Thin paper"],
        ["medium", "Medium (70–100 gsm)", "Medium paper"],
        ["thick", "Thick (over 100 gsm)", "Thick paper"],
      ),
    },
    {
      key: "fountainPen",
      label: "Fountain-pen friendly",
      options: yesNo("Fountain-pen friendly", "Not for fountain pens"),
    },
  ],
  pen: [
    {
      key: "penType",
      label: "Pen type",
      options: options(
        ["ballpoint", "Ballpoint"],
        ["gel", "Gel"],
        ["rollerball", "Rollerball"],
        ["fountain", "Fountain"],
        ["fineliner", "Fineliner"],
        ["brush", "Brush"],
      ),
    },
    {
      key: "tip",
      label: "Tip",
      options: options(
        ["extra-fine", "Extra fine (0.38 or less)", "Extra fine tip"],
        ["fine", "Fine (0.5)", "Fine tip"],
        ["medium", "Medium (0.7)", "Medium tip"],
        ["broad", "Broad (1.0 or more)", "Broad tip"],
      ),
    },
    {
      key: "ink",
      label: "Ink colour",
      options: colours(
        ["black", "blue", "red", "green", "purple", "pink", "orange", "brown"],
        " ink",
      ),
    },
    { key: "refillable", label: "Refillable", options: yesNo("Refillable", "Not refillable") },
  ],
  pencil: [
    {
      key: "pencilType",
      label: "Pencil type",
      options: options(["wooden", "Wooden"], ["mechanical", "Mechanical"], ["coloured", "Coloured"]),
    },
    {
      key: "lead",
      label: "Lead size",
      options: options(
        ["0.3", "0.3 mm"],
        ["0.5", "0.5 mm"],
        ["0.7", "0.7 mm"],
        ["0.9", "0.9 mm"],
        ["2.0", "2.0 mm"],
      ),
    },
    {
      key: "hardness",
      label: "Hardness",
      options: options(
        ["4h", "4H"],
        ["2h", "2H"],
        ["h", "H"],
        ["hb", "HB"],
        ["b", "B"],
        ["2b", "2B"],
        ["4b", "4B"],
        ["6b", "6B"],
      ),
    },
  ],
  highlighter: [
    {
      key: "colour",
      label: "Colour",
      options: colours(["yellow", "pink", "orange", "green", "blue", "purple"]),
    },
    {
      key: "hlTip",
      label: "Tip",
      options: options(
        ["chisel", "Chisel", "Chisel tip"],
        ["bullet", "Bullet", "Bullet tip"],
        ["dual", "Dual", "Dual tip"],
      ),
    },
    {
      key: "hlType",
      label: "Highlighter type",
      options: options(["liquid", "Liquid"], ["gel", "Gel"], ["dry", "Dry"]),
    },
    { key: "smears", label: "Smears ink", options: yesNo("Smears ink", "Doesn't smear") },
  ],
};

// art and colour are the look chosen with Change look, or null to guess it
// from the name (placeLook in lib/places.ts checks them).
export type Place = { id: number; name: string; createdAt: string; art: string | null; colour: string | null };
export type Item = {
  id: number;
  placeId: number;
  name: string;
  kind: Kind;
  state: ItemState;
  details: Details;
  quantity: number;
  createdAt: string;
};

export type ItemInput = {
  placeId: number;
  name: string;
  kind: Kind;
  state: ItemState;
  details: Details;
  quantity: number;
};

export type Checked = { ok: true; value: string } | { ok: false; message: string };
export type Fail = { ok: false; message: string };

export const SESSION_ENDED = "Your session ended. Sign in again.";
export const SAVE_FAILED = "Couldn't save. Try again.";
export const QUANTITY_PROBLEM = "Pick how many, from 1 to 99.";
export const CHANGED_ELSEWHERE = "This changed somewhere else. Reload to see the latest.";

export function normaliseName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

export function nameWords(name: string): string[] {
  return normaliseName(name).split(" ").filter(Boolean);
}

// Whether every typed word is the start of some word in the name.
export function startsWords(typed: string[], name: string): boolean {
  const words = nameWords(name);
  return typed.every((part) => words.some((word) => word.startsWith(part)));
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function detailOption(kind: Kind, key: string, value: unknown) {
  const spec = DETAILS[kind].find((candidate) => candidate.key === key);
  const option = spec?.options.find((candidate) => candidate.value === value);
  return spec && option ? { spec, option } : null;
}

export function detailsForKind(kind: Kind, details: Record<string, unknown>): Details {
  const kept: Details = {};
  for (const spec of DETAILS[kind]) {
    const value = details[spec.key];
    if (detailOption(kind, spec.key, value)) kept[spec.key] = value as string;
  }
  return kept;
}

export function checkDetails(kind: Kind, raw: unknown): { ok: true; value: Details } | Fail {
  if (!isPlainObject(raw)) return { ok: false, message: SAVE_FAILED };
  const valid = Object.entries(raw).every(([key, value]) => detailOption(kind, key, value));
  if (!valid) return { ok: false, message: SAVE_FAILED };
  return { ok: true, value: detailsForKind(kind, raw) };
}

function setDetails(kind: Kind, details: Details) {
  return DETAILS[kind].flatMap((spec) => {
    const found = detailOption(kind, spec.key, details[spec.key]);
    return found ? [found] : [];
  });
}

export function detailSummary(kind: Kind, details: Details): string {
  const set = setDetails(kind, details);
  return set.length === 0 ? "None yet" : set.map(({ option }) => option.short).join(" · ");
}

export function detailLabels(
  kind: Kind,
  details: Details,
): { key: string; label: string; value: string }[] {
  return setDetails(kind, details).map(({ spec, option }) => ({
    key: spec.key,
    label: spec.label,
    value: option.label,
  }));
}

export function checkQuantity(raw: unknown): { ok: true; value: number } | Fail {
  const value =
    typeof raw === "number" ? raw : typeof raw === "string" && /^\d+$/.test(raw.trim()) ? Number(raw.trim()) : NaN;
  if (!Number.isInteger(value) || value < 1 || value > QUANTITY_MAX) {
    return { ok: false, message: QUANTITY_PROBLEM };
  }
  return { ok: true, value };
}

export function duplicatePlaceMessage(name: string): string {
  return `You already have a place called ${name}.`;
}

export function checkPlaceName(raw: string, existing: Place[], exceptId?: number): Checked {
  const value = raw.trim();
  if (value === "") return { ok: false, message: "Give the place a name." };
  if (value.length > PLACE_NAME_MAX) {
    return { ok: false, message: `Keep place names to ${PLACE_NAME_MAX} characters.` };
  }
  const clash = existing.find(
    (place) => place.id !== exceptId && place.name.toLowerCase() === value.toLowerCase(),
  );
  if (clash) return { ok: false, message: duplicatePlaceMessage(clash.name) };
  return { ok: true, value };
}

export function checkItemName(raw: string): Checked {
  const value = raw.trim();
  if (value === "") return { ok: false, message: "Give the item a name." };
  if (value.length > ITEM_NAME_MAX) {
    return { ok: false, message: `Keep item names to ${ITEM_NAME_MAX} characters.` };
  }
  return { ok: true, value };
}

export function isKind(v: unknown): v is Kind {
  return typeof v === "string" && (KINDS as readonly string[]).includes(v);
}

export function isItemState(v: unknown): v is ItemState {
  return typeof v === "string" && (STATES as readonly string[]).includes(v);
}

function isId(v: unknown): v is number {
  return Number.isInteger(v) && (v as number) > 0;
}

// The server's check of an item the form sends. Anything the form itself
// can't produce gets the plain "Couldn't save" message.
export function checkItemInput(input: unknown): { ok: true; value: ItemInput } | Fail {
  if (!isPlainObject(input) || typeof input.name !== "string") {
    return { ok: false, message: SAVE_FAILED };
  }
  const name = checkItemName(input.name);
  if (!name.ok) return name;
  if (!isKind(input.kind) || !isItemState(input.state) || !isId(input.placeId)) {
    return { ok: false, message: SAVE_FAILED };
  }
  const details = checkDetails(input.kind, input.details);
  if (!details.ok) return details;
  const quantity = checkQuantity(input.quantity);
  if (!quantity.ok) return quantity;
  return {
    ok: true,
    value: {
      placeId: input.placeId,
      name: name.value,
      kind: input.kind,
      state: input.state,
      details: details.value,
      quantity: quantity.value,
    },
  };
}

const DAY_MS = 86_400_000;

export function waitingLabel(createdAt: string, now: Date): string {
  const days = Math.floor((now.getTime() - Date.parse(createdAt)) / DAY_MS);
  if (days < 1) return "Waiting since today";
  return days === 1 ? "Waiting 1 day" : `Waiting ${days} days`;
}

export function itemCounts(items: Item[]): Map<number, number> {
  const counts = new Map<number, number>();
  for (const item of items) counts.set(item.placeId, (counts.get(item.placeId) ?? 0) + 1);
  return counts;
}

export function resolveSelection(
  places: Place[],
  items: Item[],
  params: { place?: string; item?: string },
): { placeId: number | null; itemId: number | null } {
  if (places.length === 0) return { placeId: null, itemId: null };
  const askedPlace = Number(params.place);
  const placeId = places.some((place) => place.id === askedPlace) ? askedPlace : places[0].id;
  const inPlace = items.filter((item) => item.placeId === placeId);
  const askedItem = Number(params.item);
  const itemId = inPlace.some((item) => item.id === askedItem)
    ? askedItem
    : (inPlace[0]?.id ?? null);
  return { placeId, itemId };
}

export function deletePlaceBlockedMessage(placeName: string, count: number): string {
  const things = count === 1 ? "1 item" : `${count} items`;
  return `Move or delete the ${things} in ${placeName} first.`;
}

// PostgREST answers an invalid session token with PGRST301 and, from
// version 12, an expired one with PGRST303.
const SESSION_ERROR_CODES = ["PGRST301", "PGRST303"];
// PostgREST's answer when .single() finds no row: it was deleted, or changed,
// somewhere else.
const NO_ROW = "PGRST116";

export function failureMessage(code: string | undefined): string {
  if (code === NO_ROW) return CHANGED_ELSEWHERE;
  return code !== undefined && SESSION_ERROR_CODES.includes(code) ? SESSION_ENDED : SAVE_FAILED;
}

export const PLACE_COLUMNS = "id,name,created_at,art,colour";
export const ITEM_COLUMNS = "id,place_id,name,kind,state,details,quantity,created_at";

type PlaceRow = { id: number; name: string; created_at: string; art?: string | null; colour?: string | null };
type ItemRow = {
  id: number;
  place_id: number;
  name: string;
  kind: Kind;
  state: ItemState;
  details: unknown;
  quantity: number;
  created_at: string;
};

export function placeFromRow(row: PlaceRow): Place {
  return { id: row.id, name: row.name, createdAt: row.created_at, art: row.art ?? null, colour: row.colour ?? null };
}

export function itemFromRow(row: ItemRow): Item {
  return {
    id: row.id,
    placeId: row.place_id,
    name: row.name,
    kind: row.kind,
    state: row.state,
    details: detailsForKind(row.kind, isPlainObject(row.details) ? row.details : {}),
    quantity: row.quantity,
    createdAt: row.created_at,
  };
}
