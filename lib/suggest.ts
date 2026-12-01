import { type Details, detailsForKind, type Item, type Kind, normaliseName } from "./inventory.ts";
import type { Product } from "./products.ts";

export type Suggestion = { name: string; kind: Kind; details: Details; own: boolean };

export const SUGGESTION_LIMIT = 6;

// The person's own items first (one per name, from the newest), then the
// starter products they haven't logged. An own item with a starter's name
// keeps its own details and takes the starter's for the rest.
export function suggestionPool(items: Item[], products: Product[]): Suggestion[] {
  const newestFirst = [...items].sort(
    (a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id,
  );
  const productsByName = new Map(products.map((product) => [normaliseName(product.name), product]));
  const ownNames = new Set<string>();
  const own: Suggestion[] = [];
  for (const item of newestFirst) {
    const key = normaliseName(item.name);
    if (ownNames.has(key)) continue;
    ownNames.add(key);
    const starter = productsByName.get(key);
    own.push({
      name: item.name,
      kind: item.kind,
      details: detailsForKind(item.kind, { ...starter?.details, ...item.details }),
      own: true,
    });
  }
  const starters = products
    .filter((product) => !ownNames.has(normaliseName(product.name)))
    .map((product) => ({ ...product, own: false }));
  return [...own, ...starters];
}

// Every typed word has to be the start of some word in the name.
export function matchSuggestions(text: string, pool: Suggestion[]): Suggestion[] {
  const typed = normaliseName(text).split(" ").filter(Boolean);
  if (typed.length === 0) return [];
  return pool
    .filter((suggestion) => {
      const words = normaliseName(suggestion.name).split(" ");
      return typed.every((part) => words.some((word) => word.startsWith(part)));
    })
    .slice(0, SUGGESTION_LIMIT);
}

const TYPE_WORDS: Record<string, Kind> = {
  pen: "pen",
  pens: "pen",
  gel: "pen",
  ballpoint: "pen",
  rollerball: "pen",
  fountain: "pen",
  fineliner: "pen",
  brush: "pen",
  notebook: "notebook",
  notebooks: "notebook",
  journal: "notebook",
  spiral: "notebook",
  notepad: "notebook",
  sketchbook: "notebook",
  planner: "notebook",
  pencil: "pencil",
  pencils: "pencil",
  mechanical: "pencil",
  highlighter: "highlighter",
  highlighters: "highlighter",
  mildliner: "highlighter",
  textliner: "highlighter",
};

// English puts the noun last ("fountain pen friendly notebook"), so the last
// type word in the name wins.
export function guessKind(name: string): Kind | null {
  let guess: Kind | null = null;
  for (const word of normaliseName(name).split(" ")) {
    if (Object.hasOwn(TYPE_WORDS, word)) guess = TYPE_WORDS[word];
  }
  return guess;
}
