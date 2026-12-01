import { nameWords } from "./inventory.ts";

// What a place is, for its drawing and colour on the overview. It's guessed
// from the place's name; choosing it needs a database column and comes later.
export const PLACE_TYPES = ["backpack", "desk", "shelf", "pouch", "box"] as const;
export type PlaceType = (typeof PLACE_TYPES)[number];

const TYPE_WORDS: Record<PlaceType, string[]> = {
  backpack: ["backpack", "bag", "rucksack", "knapsack", "tote", "satchel", "purse"],
  desk: ["desk", "table", "workspace", "office", "studio"],
  shelf: ["shelf", "bookshelf", "bookcase", "shelves", "shelving", "cabinet", "cupboard"],
  pouch: ["pouch", "case", "pencilcase", "wallet", "roll", "pocket", "sleeve"],
  box: ["box", "drawer", "bin", "tin", "crate", "caddy", "tray", "basket", "jar"],
};

export const PLACE_COLOURS: Record<PlaceType, string> = {
  backpack: "var(--color-blush)",
  desk: "var(--color-butter)",
  shelf: "var(--color-mint)",
  pouch: "#e9e0f7",
  box: "var(--color-slot)",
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
