import { type Fail, nameWords, SAVE_FAILED } from "./inventory.ts";

// A place's look on the overview: its drawing and its colour. Each can be
// chosen with Change look; until then it's guessed from the place's name.
export const PLACE_TYPES = ["backpack", "desk", "shelf", "pouch", "box"] as const;
export type PlaceType = (typeof PLACE_TYPES)[number];

export const PLACE_COLOUR_NAMES = ["blush", "butter", "mint", "lilac", "sand", "sky"] as const;
export type PlaceColour = (typeof PLACE_COLOUR_NAMES)[number];
export type PlaceLook = { art: PlaceType; colour: PlaceColour };

export const PLACE_TYPE_LABELS: Record<PlaceType, string> = {
  backpack: "Backpack",
  desk: "Desk",
  shelf: "Shelf",
  pouch: "Pouch",
  box: "Box",
};

export const PLACE_COLOUR_LABELS: Record<PlaceColour, string> = {
  blush: "Pink",
  butter: "Yellow",
  mint: "Green",
  lilac: "Lilac",
  sand: "Sand",
  sky: "Blue",
};

export const PLACE_COLOURS: Record<PlaceColour, string> = {
  blush: "var(--color-blush)",
  butter: "var(--color-butter)",
  mint: "var(--color-mint)",
  lilac: "#e9e0f7",
  sand: "var(--color-slot)",
  sky: "#d6e8f5",
};

// Each drawing's colour when none has been chosen.
const TYPE_COLOURS: Record<PlaceType, PlaceColour> = {
  backpack: "blush",
  desk: "butter",
  shelf: "mint",
  pouch: "lilac",
  box: "sand",
};

const TYPE_WORDS: Record<PlaceType, string[]> = {
  backpack: ["backpack", "bag", "rucksack", "knapsack", "tote", "satchel", "purse"],
  desk: ["desk", "table", "workspace", "office", "studio"],
  shelf: ["shelf", "bookshelf", "bookcase", "shelves", "shelving", "cabinet", "cupboard"],
  pouch: ["pouch", "case", "pencilcase", "wallet", "roll", "pocket", "sleeve"],
  box: ["box", "drawer", "bin", "tin", "crate", "caddy", "tray", "basket", "jar"],
};

// The last type word wins, as with item types: "Backpack front pocket" is a
// pouch. A name with none is a box.
export function guessPlaceType(name: string): PlaceType {
  let found: PlaceType = "box";
  for (const word of nameWords(name)) {
    const type = PLACE_TYPES.find((candidate) => TYPE_WORDS[candidate].includes(word));
    if (type) found = type;
  }
  return found;
}

function isPlaceType(v: unknown): v is PlaceType {
  return typeof v === "string" && (PLACE_TYPES as readonly string[]).includes(v);
}

function isPlaceColour(v: unknown): v is PlaceColour {
  return typeof v === "string" && (PLACE_COLOUR_NAMES as readonly string[]).includes(v);
}

// A chosen drawing or colour wins, each on its own; anything not chosen is
// guessed, the colour from the drawing.
export function placeLook(place: { name: string; art?: unknown; colour?: unknown }): PlaceLook {
  const art = isPlaceType(place.art) ? place.art : guessPlaceType(place.name);
  const colour = isPlaceColour(place.colour) ? place.colour : TYPE_COLOURS[art];
  return { art, colour };
}

// The server's check of a look sent from Change look.
export function checkPlaceLook(raw: unknown): { ok: true; value: PlaceLook } | Fail {
  if (typeof raw !== "object" || raw === null) return { ok: false, message: SAVE_FAILED };
  const { art, colour } = raw as Record<string, unknown>;
  if (!isPlaceType(art) || !isPlaceColour(colour)) return { ok: false, message: SAVE_FAILED };
  return { ok: true, value: { art, colour } };
}
